from contextlib import asynccontextmanager
import logging
from uuid import uuid4
from datetime import datetime, timezone
from sqlalchemy import text, select
from sqlalchemy.exc import IntegrityError
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from argon2 import PasswordHasher
from slowapi import Limiter
from slowapi.errors import RateLimitExceeded
from slowapi.extension import _rate_limit_exceeded_handler
from app.api.routes.profiles import router
from app.api.routes.auth import router as auth_router, limiter
from app.core.config import settings
from app.db.base import Base
from app.db.session import engine, SessionLocal
from app.models.entities import Profile, Measurement, Consent, AuditEvent, Account, BootstrapState

hasher = PasswordHasher()


def initialize_superadmin():
    if not settings.initial_superadmin_dni or not settings.initial_superadmin_password:
        return
    with SessionLocal() as db:
        try:
            if db.scalar(select(BootstrapState).where(BootstrapState.key == 'initial-superadmin')):
                return
            if db.scalar(select(Account.id).limit(1)):
                db.add(BootstrapState(key='initial-superadmin', completed_at=datetime.now(timezone.utc)))
                db.commit()
                return
            account = Account(
                dni=settings.initial_superadmin_dni,
                display_name=settings.initial_superadmin_name,
                password_hash=hasher.hash(settings.initial_superadmin_password),
                role='SUPERADMIN',
                organization_id=settings.organization_id,
                active=True,
            )
            db.add(account)
            db.flush()
            db.add(BootstrapState(key='initial-superadmin', completed_at=datetime.now(timezone.utc)))
            db.add(AuditEvent(actor_id=account.id, action='bootstrap.superadmin', resource='/auth/accounts', outcome='success'))
            db.commit()
        except IntegrityError:
            db.rollback()
            # A concurrent startup may have completed the unique bootstrap first.
            with SessionLocal() as check:
                if not check.scalar(select(BootstrapState).where(BootstrapState.key == 'initial-superadmin')):
                    raise


@asynccontextmanager
async def lifespan(app: FastAPI):
    if settings.demo_mode:
        Base.metadata.create_all(bind=engine)
    else:
        with engine.connect() as connection:
            version = connection.execute(text('SELECT version_num FROM alembic_version')).scalar()
            if version != '0003':
                raise RuntimeError('Ejecuta alembic upgrade head antes de iniciar la API.')
        initialize_superadmin()
    yield


app = FastAPI(title='BODYVISION AI API', version='4.1.0', openapi_url='/api/openapi.json', lifespan=lifespan)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=['*'],
    allow_headers=['*'],
)
app.include_router(router, prefix='/api/v1')
app.include_router(auth_router, prefix='/api/v1/auth')


@app.exception_handler(Exception)
async def internal_error(request: Request, exc: Exception):
    correlation_id = str(uuid4())
    logging.getLogger('bodyvision').error('request_failed id=%s type=%s', correlation_id, type(exc).__name__)
    return JSONResponse(status_code=500, content={'code': 'INTERNAL_ERROR', 'message': 'Error interno del servidor.', 'correlation_id': correlation_id})


@app.get('/api/v1/ready')
def readiness():
    with engine.connect() as connection:
        connection.execute(text('SELECT 1'))
    return {'status': 'ready'}


@app.middleware('http')
async def private_responses(request: Request, call_next):
    response = await call_next(request)
    response.headers['Cache-Control'] = 'no-store'
    response.headers['X-Content-Type-Options'] = 'nosniff'
    return response
