import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from app.main import app
from app.api.identity import Actor, identity
from app.core.config import settings
from app.db.base import Base
from app.db.session import get_db
from app.models.entities import Account
from app.api.routes.auth import hasher, token_for


@pytest.fixture
def auth_database(monkeypatch):
    monkeypatch.setattr(settings, 'demo_mode', False)
    monkeypatch.setattr(settings, 'auth_secret', 'test-only-secret-key-with-more-than-32-characters')
    engine = create_engine('sqlite://', connect_args={'check_same_thread': False}, poolclass=StaticPool)
    Base.metadata.create_all(bind=engine)
    with engine.begin() as connection:
        connection.execute(text('CREATE TABLE alembic_version (version_num VARCHAR(32) PRIMARY KEY)'))
        connection.execute(text("INSERT INTO alembic_version VALUES ('0003')"))
    monkeypatch.setattr('app.main.engine', engine)
    factory = sessionmaker(bind=engine, autoflush=False, autocommit=False)

    def override_db():
        db = factory()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides.pop(identity, None)
    with factory() as db:
        root = Account(dni='000000001', display_name='Root de prueba',
                       password_hash=hasher.hash('Test-password-only-123!'),
                       role='SUPERADMIN', organization_id='org-test', active=True)
        db.add(root)
        db.commit()
        db.refresh(root)
        root_id = root.id
    yield factory, root_id
    app.dependency_overrides.clear()
    engine.dispose()


def test_dni_login_issues_short_lived_signed_token(auth_database):
    with TestClient(app) as client:
        response = client.post('/api/v1/auth/login', json={
            'dni': '000000001', 'password': 'Test-password-only-123!'
        })
        assert response.status_code == 200
        payload = response.json()
        assert payload['token_type'] == 'bearer'
        assert payload['expires_in'] == 28800
        assert payload['user']['role'] == 'SUPERADMIN'
        me = client.get('/api/v1/auth/me', headers={'Authorization': 'Bearer '+payload['access_token']})
        assert me.status_code == 200
        assert me.json()['role'] == 'SUPERADMIN'


def test_wrong_password_is_rejected(auth_database):
    with TestClient(app) as client:
        response = client.post('/api/v1/auth/login', json={
            'dni': '000000001', 'password': 'not-the-password'
        })
        assert response.status_code == 401


def test_superadmin_can_create_accounts_and_dni_is_masked(auth_database):
    app.dependency_overrides[identity] = lambda: Actor('root-id', 'org-test', frozenset({
        'bodyvision:read', 'bodyvision:write', 'bodyvision:admin', 'bodyvision:superadmin'
    }), 'SUPERADMIN')
    with TestClient(app) as client:
        created = client.post('/api/v1/auth/accounts', json={
            'dni': '12345678', 'display_name': 'Profesional de prueba',
            'password': 'Temporary-password-123!', 'role': 'PROFESIONAL'
        })
        assert created.status_code == 201
        listing = client.get('/api/v1/auth/accounts')
        assert listing.status_code == 200
        assert any(row['dni_masked'].endswith('5678') for row in listing.json())
        assert '12345678' not in listing.text


def test_regular_admin_cannot_create_another_admin(auth_database):
    app.dependency_overrides[identity] = lambda: Actor('admin-id', 'org-test', frozenset({
        'bodyvision:read', 'bodyvision:write', 'bodyvision:admin'
    }), 'ADMIN')
    with TestClient(app) as client:
        response = client.post('/api/v1/auth/accounts', json={
            'dni': '12345678', 'display_name': 'Cuenta de prueba',
            'password': 'Temporary-password-123!', 'role': 'ADMIN'
        })
        assert response.status_code == 403
