from alembic import op
import sqlalchemy as sa

revision = '0003'
down_revision = '0002'


def upgrade():
    op.create_table(
        'accounts',
        sa.Column('id', sa.String(36), primary_key=True),
        sa.Column('dni', sa.String(9), nullable=False, unique=True),
        sa.Column('display_name', sa.String(120), nullable=False),
        sa.Column('password_hash', sa.String(255), nullable=False),
        sa.Column('role', sa.String(24), nullable=False),
        sa.Column('organization_id', sa.String(36), nullable=False),
        sa.Column('active', sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index('ix_accounts_dni', 'accounts', ['dni'], unique=True)
    op.create_index('ix_accounts_organization_id', 'accounts', ['organization_id'])
    op.create_table(
        'bootstrap_state',
        sa.Column('key', sa.String(64), primary_key=True),
        sa.Column('completed_at', sa.DateTime(timezone=True), nullable=False),
    )


def downgrade():
    op.drop_table('bootstrap_state')
    op.drop_index('ix_accounts_organization_id', table_name='accounts')
    op.drop_index('ix_accounts_dni', table_name='accounts')
    op.drop_table('accounts')
