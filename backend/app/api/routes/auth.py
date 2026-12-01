from datetime import datetime, timedelta, timezone
import jwt
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError, VerificationError
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from slowapi import Limiter
from slowapi.util import get_remote_address
from app.api.identity import Actor, identity
from app.core.config import settings
from app.db.session import get_db
from app.models.entities import Account, AuditEvent

DUMMY_PASSWORD_HASH = '$argon2id$v=19$m=65536,t=3,p=4$p9HAxgimy5+SSwJxEUn7fA$g/uLhx5MwIXnFETl8MUgHygzqg+bek3jw/GtgwSCcEc'

router = APIRouter()
limiter = Limiter(key_func=get_remote_address)
hasher = PasswordHasher()
ROLES = {'SUPERADMIN', 'ADMIN', 'PROFESIONAL', 'SUPERVISOR'}
ROLE_SCOPES = {
    'SUPERADMIN': 'bodyvision:read bodyvision:write bodyvision:admin bodyvision:superadmin',
    'ADMIN': 'bodyvision:read bodyvision:write bodyvision:admin',
    'PROFESIONAL': 'bodyvision:read bodyvision:write',
    'SUPERVISOR': 'bodyvision:read',
}


class LoginInput(BaseModel):
    dni: str = Field(pattern=r'^\d{8,9}$')
    password: str = Field(min_length=1, max_length=128)


class AccountCreate(BaseModel):
    dni: str = Field(pattern=r'^\d{8,9}$')
    display_name: str = Field(min_length=2, max_length=120)
    password: str = Field(min_length=12, max_length=128)
    role: str


class AccountUpdate(BaseModel):
    display_name: str | None = Field(default=None, min_length=2, max_length=120)
    role: str | None = None
    active: bool | None = None
    password: str | None = Field(default=None, min_length=12, max_length=128)


def token_for(account: Account) -> str:
    now = datetime.now(timezone.utc)
    return jwt.encode({
        'sub': account.id, 'org_id': account.organization_id,
        'scope': ROLE_SCOPES[account.role], 'role': account.role,
        'auth_type': 'bodyvision-local', 'iat': now,
        'exp': now + timedelta(hours=8),
    }, settings.auth_secret, algorithm='HS256')


def require_admin(actor: Actor) -> None:
    if 'bodyvision:admin' not in actor.scopes:
        raise HTTPException(403, 'Se requiere el rol de administrador.')


def require_superadmin(actor: Actor) -> None:
    if 'bodyvision:superadmin' not in actor.scopes:
        raise HTTPException(403, 'Solo el Superadministrador puede realizar esta acción.')


@router.post('/login')
@limiter.limit('5/minute')
def login(request: Request, payload: LoginInput, db: Session = Depends(get_db)):
    account = db.scalar(select(Account).where(Account.dni == payload.dni))
    try:
        valid = hasher.verify(account.password_hash if account else DUMMY_PASSWORD_HASH, payload.password)
    except (VerifyMismatchError, VerificationError):
        valid = False
    if not account or not valid or not account.active:
        raise HTTPException(401, 'DNI o contraseña incorrectos.')
    if hasher.check_needs_rehash(account.password_hash):
        account.password_hash = hasher.hash(payload.password)
        db.commit()
    db.add(AuditEvent(actor_id=account.id, action='auth.login', resource='/auth/login', outcome='success'))
    db.commit()
    return {'access_token': token_for(account), 'token_type': 'bearer', 'expires_in': 28800,
            'user': {'id': account.id, 'display_name': account.display_name, 'role': account.role}}


@router.get('/me')
def me(actor: Actor = Depends(identity)):
    return {'id': actor.id, 'role': actor.role, 'organization_id': actor.organization}


@router.get('/accounts')
def list_accounts(db: Session = Depends(get_db), actor: Actor = Depends(identity)):
    require_admin(actor)
    rows = db.scalars(select(Account).where(Account.organization_id == actor.organization).order_by(Account.created_at.desc())).all()
    return [{'id': a.id, 'dni_masked': '••••' + a.dni[-4:], 'display_name': a.display_name,
             'role': a.role, 'active': a.active, 'created_at': a.created_at} for a in rows]


@router.post('/accounts', status_code=201)
def create_account(payload: AccountCreate, db: Session = Depends(get_db), actor: Actor = Depends(identity)):
    require_admin(actor)
    role = payload.role.upper()
    if role not in ROLES:
        raise HTTPException(422, 'Rol no válido.')
    if role in {'SUPERADMIN', 'ADMIN'}:
        require_superadmin(actor)
    account = Account(dni=payload.dni, display_name=payload.display_name.strip(),
                      password_hash=hasher.hash(payload.password), role=role,
                      organization_id=actor.organization)
    db.add(account)
    try:
        db.flush()
        db.add(AuditEvent(actor_id=actor.id, action='account.create', resource='/auth/accounts/'+account.id, outcome='success'))
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(409, 'Ya existe una cuenta con ese DNI.') from exc
    return {'id': account.id, 'display_name': account.display_name, 'role': account.role}


@router.patch('/accounts/{account_id}')
def update_account(account_id: str, payload: AccountUpdate, db: Session = Depends(get_db), actor: Actor = Depends(identity)):
    require_admin(actor)
    account = db.get(Account, account_id)
    if not account or account.organization_id != actor.organization:
        raise HTTPException(404, 'Cuenta no encontrada.')
    if account.role in {'SUPERADMIN', 'ADMIN'}:
        require_superadmin(actor)
    if account.id == actor.id and (payload.active is False or payload.role is not None):
        raise HTTPException(409, 'No puedes desactivar ni cambiar tu propio rol.')
    if payload.active is False and account.role == 'SUPERADMIN':
        remaining = db.scalar(select(Account.id).where(Account.role == 'SUPERADMIN', Account.active.is_(True), Account.id != account.id))
        if not remaining:
            raise HTTPException(409, 'Debe existir al menos un Superadministrador activo.')
    changes = payload.model_dump(exclude_unset=True, exclude_none=True)
    if 'role' in changes:
        role = changes['role'].upper()
        if role not in ROLES:
            raise HTTPException(422, 'Rol no válido.')
        if role in {'SUPERADMIN', 'ADMIN'}:
            require_superadmin(actor)
        account.role = role
    if 'display_name' in changes:
        account.display_name = changes['display_name'].strip()
    if 'active' in changes:
        account.active = changes['active']
    if changes.get('password'):
        account.password_hash = hasher.hash(changes['password'])
    db.add(AuditEvent(actor_id=actor.id, action='account.update', resource='/auth/accounts/'+account.id, outcome='success'))
    db.commit()
    return {'id': account.id, 'display_name': account.display_name, 'role': account.role, 'active': account.active}


@router.delete('/accounts/{account_id}', status_code=204)
def disable_account(account_id: str, db: Session = Depends(get_db), actor: Actor = Depends(identity)):
    require_admin(actor)
    account = db.get(Account, account_id)
    if not account or account.organization_id != actor.organization:
        raise HTTPException(404, 'Cuenta no encontrada.')
    if account.id == actor.id:
        raise HTTPException(409, 'No puedes desactivar tu propia cuenta.')
    if account.role == 'SUPERADMIN':
        require_superadmin(actor)
        remaining = db.scalar(select(Account.id).where(Account.role == 'SUPERADMIN', Account.active.is_(True), Account.id != account.id))
        if not remaining:
            raise HTTPException(409, 'Debe existir al menos un Superadministrador activo.')
    account.active = False
    db.add(AuditEvent(actor_id=actor.id, action='account.disable', resource='/auth/accounts/'+account.id, outcome='success'))
    db.commit()
