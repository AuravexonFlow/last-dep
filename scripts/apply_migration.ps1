<#
Apply the Supabase/Postgres migration `supabase/migrations/001_create_admin_user_audit_table.sql`.

This helper attempts to run the migration using `psql` if available. If `psql` is not installed
you can copy the SQL into the Supabase SQL editor instead.

Usage (PowerShell):

# Option A: provide a Postgres connection string
.
#  $env:PG_CONN = 'postgres://username:password@db-host:5432/postgres'
#  ./scripts/apply_migration.ps1

# Option B: rely on SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (not used directly by psql)
#  - Open `supabase/migrations/001_create_admin_user_audit_table.sql` and run it in the Supabase SQL editor.

# Note: Running migrations affects your database. Make a backup if unsure.
#>

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$migrationFile = Join-Path $scriptDir '..\supabase\migrations\001_create_admin_user_audit_table.sql' | Resolve-Path -ErrorAction SilentlyContinue
if (-not $migrationFile) {
    Write-Error "Migration file not found at supabase/migrations/001_create_admin_user_audit_table.sql"
    exit 1
}

$psql = Get-Command psql -ErrorAction SilentlyContinue
if ($psql) {
    if (-not $env:PG_CONN) {
        Write-Host "psql found. Please set the environment variable PG_CONN with your Postgres connection string."
        Write-Host "Example (PowerShell):`n  $env:PG_CONN = 'postgres://user:pass@host:5432/postgres'`
        exit 1
    }

    Write-Host "Running migration using psql..."
    & psql $env:PG_CONN -f $migrationFile
    if ($LASTEXITCODE -eq 0) {
        Write-Host "Migration applied successfully."
    } else {
        Write-Error "psql exited with code $LASTEXITCODE. Check output above for errors."
    }
    exit $LASTEXITCODE
} else {
    Write-Host "psql not found on PATH."
    Write-Host "Two options:"
    Write-Host "  1) Install psql (Postgres client) and re-run this script after setting PG_CONN."
    Write-Host "  2) Open the Supabase dashboard for your project, go to SQL editor, and paste the contents of:`n    supabase/migrations/001_create_admin_user_audit_table.sql`n    then run it there."
    exit 0
}
