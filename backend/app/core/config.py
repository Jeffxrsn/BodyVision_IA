from urllib.parse import urlsplit
from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


def https_endpoint(value: str, *, origin: bool = False) -> bool:
    url = urlsplit(value)
    return bool(url.scheme == 'https' and url.hostname and not url.username and not url.password
                and not url.query and not url.fragment and '*' not in value
                and (not origin or not url.path))


class Settings(BaseSettings):
    database_url: str = 'sqlite:///./bodyvision.db'
    cors_origins: str = 'http://localhost:5173'
    demo_mode: bool = True
    oidc_issuer: str = ''
    oidc_audience: str = ''
    oidc_jwks_url: str = ''
    auth_secret: str = ''
    initial_superadmin_dni: str = '000000001'
    initial_superadmin_password: str = ''
    initial_superadmin_name: str = 'Superadministrador'
    organization_id: str = '00000000-0000-4000-8000-000000000001'

    model_config = SettingsConfigDict(env_file='.env', extra='ignore')

    @model_validator(mode='after')
    def validate_runtime(self) -> 'Settings':
        for prefix in ('postgres://', 'postgresql://'):
            if self.database_url.startswith(prefix):
                self.database_url = 'postgresql+psycopg://' + self.database_url[len(prefix):]
        if not self.demo_mode:
            if not self.database_url.startswith(('postgresql://', 'postgresql+psycopg://')):
                raise ValueError('Configura PostgreSQL persistente.')
            if len(self.auth_secret) < 32:
                raise ValueError('AUTH_SECRET debe tener al menos 32 caracteres aleatorios.')
            if not self.cors_origin_list or any(not https_endpoint(origin, origin=True) for origin in self.cors_origin_list):
                raise ValueError('Configura los orígenes HTTPS del frontend.')
            if bool(self.initial_superadmin_dni) != bool(self.initial_superadmin_password):
                raise ValueError('Configura juntos INITIAL_SUPERADMIN_DNI y INITIAL_SUPERADMIN_PASSWORD.')
            if self.initial_superadmin_dni and not __import__('re').fullmatch(r'\d{8,9}', self.initial_superadmin_dni):
                raise ValueError('INITIAL_SUPERADMIN_DNI debe tener 8 o 9 dígitos.')
            if self.initial_superadmin_password and len(self.initial_superadmin_password) < 12:
                raise ValueError('La contraseña inicial debe tener al menos 12 caracteres.')
        return self

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(',') if origin.strip()]


settings = Settings()
