#!/usr/bin/env python3
"""Automatiza las tareas comunes de Proveo. Solo usa la biblioteca estándar de Python.

Uso:
    python scripts/proveo.py docker    Levanta todo con Docker Compose en segundo plano (opción por defecto)
    python scripts/proveo.py detener   Apaga los contenedores de Docker (los datos se conservan)
    python scripts/proveo.py setup     Crea .env (con JWT_SECRET aleatorio) e instala dependencias
    python scripts/proveo.py db        Crea (o reinicia) la base MySQL y carga los datos de demo
    python scripts/proveo.py dev       Levanta backend (puerto 3000) y frontend (puerto 5173) sin Docker
    python scripts/proveo.py test      Ejecuta las pruebas del backend y compila el frontend
    python scripts/proveo.py todo      setup + db + dev

Sin argumentos (por ejemplo, con el botón de ejecutar de VS Code) se usa `docker`.
Para `db` se necesita el cliente `mysql` en el PATH (o la variable MYSQL_BIN).
"""
import os
import secrets
import shutil
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

# La consola de Windows puede no usar UTF-8 por defecto.
sys.stdout.reconfigure(encoding="utf-8")
sys.stderr.reconfigure(encoding="utf-8")

ROOT = Path(__file__).resolve().parent.parent
ENV_FILE = ROOT / ".env"
SQL_FILES = [
    ROOT / "backend/db/init.sql",
    ROOT / "backend/db/migrations/001_esquema.sql",
    ROOT / "backend/db/migrations/001_zonas_servicios.sql",
    ROOT / "backend/db/migrations/002_datos.sql",
    ROOT / "backend/db/migrations/003_procedimiento.sql",
    ROOT / "backend/db/migrations/004_google_auth.sql",
]

ENV_TEMPLATE = """# Generado por scripts/proveo.py
PORT=3000
FRONTEND_URL=http://localhost:5173

# MySQL. Con `python scripts/proveo.py docker` el contenedor expone el puerto 3307.
DB_HOST=localhost
DB_PORT=3306
DB_NAME=proveo
DB_USER=proveo
DB_PASSWORD=proveo_dev
DB_ROOT_PASSWORD=root_dev

JWT_SECRET={jwt}
"""


def info(msg):
    print(f"\033[36m▶ {msg}\033[0m", flush=True)


def fail(msg):
    print(f"\033[31m✖ {msg}\033[0m", file=sys.stderr)
    sys.exit(1)


def tool(name):
    path = shutil.which(name)
    if not path:
        fail(f"No se encontró '{name}' en el PATH. Instálalo e inténtalo de nuevo.")
    return path


def run(cmd, cwd=ROOT, **kwargs):
    info(" ".join(str(c) for c in cmd))
    result = subprocess.run(cmd, cwd=cwd, **kwargs)
    if result.returncode != 0:
        fail(f"El comando terminó con código {result.returncode}.")
    return result


def load_env():
    if not ENV_FILE.exists():
        fail("No existe .env. Ejecuta primero: python scripts/proveo.py setup")
    env = {}
    for line in ENV_FILE.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            key, value = line.split("=", 1)
            env[key.strip()] = value.strip()
    return env


def crear_env():
    if ENV_FILE.exists():
        info(".env ya existe; se conserva.")
        return
    ENV_FILE.write_text(ENV_TEMPLATE.format(jwt=secrets.token_hex(48)), encoding="utf-8")
    info("Se creó .env con un JWT_SECRET aleatorio.")


def setup():
    crear_env()
    npm = tool("npm")
    for folder in ("backend", "frontend"):
        run([npm, "install", "--no-audit", "--no-fund"], cwd=ROOT / folder)


def db():
    env = load_env()
    mysql = os.environ.get("MYSQL_BIN") or tool("mysql")
    root_password = env.get("DB_ROOT_PASSWORD", "")
    base = [mysql, "-h", env.get("DB_HOST", "localhost"), "-P", env.get("DB_PORT", "3306"),
            "-u", "root", "--default-character-set=utf8mb4",
            # La API guarda y lee las fechas en UTC; los datos demo deben cargarse igual.
            "--init-command=SET time_zone = '+00:00'"]
    child_env = {**os.environ, "MYSQL_PWD": root_password}

    name, user, password = env["DB_NAME"], env["DB_USER"], env["DB_PASSWORD"]
    info(f"Reiniciando la base '{name}' (se borran los datos anteriores)")
    admin_sql = f"""
        DROP DATABASE IF EXISTS `{name}`;
        CREATE DATABASE `{name}` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
        CREATE USER IF NOT EXISTS '{user}'@'%' IDENTIFIED BY '{password}';
        CREATE USER IF NOT EXISTS '{user}'@'localhost' IDENTIFIED BY '{password}';
        GRANT ALL PRIVILEGES ON `{name}`.* TO '{user}'@'%';
        GRANT ALL PRIVILEGES ON `{name}`.* TO '{user}'@'localhost';
        SET GLOBAL log_bin_trust_function_creators = 1;
        FLUSH PRIVILEGES;
    """
    run(base, input=admin_sql.encode("utf-8"), env=child_env)
    for sql_file in SQL_FILES:
        info(f"Cargando {sql_file.relative_to(ROOT)}")
        with open(sql_file, "rb") as handle:
            run(base + [name], stdin=handle, env=child_env)
    info("Base lista. Cuentas demo (contraseña Proveo2026!): cliente@proveo.mx, proveedor@proveo.mx, admin@proveo.mx")


def dev():
    load_env()
    npm = tool("npm")
    procesos = [
        subprocess.Popen([npm, "run", "dev"], cwd=ROOT / "backend"),
        subprocess.Popen([npm, "run", "dev"], cwd=ROOT / "frontend"),
    ]
    info("Backend en http://localhost:3000 · Frontend en http://localhost:5173 (Ctrl+C para salir)")
    try:
        while all(p.poll() is None for p in procesos):
            time.sleep(1)
    except KeyboardInterrupt:
        pass
    finally:
        for p in procesos:
            if p.poll() is None:
                p.terminate()


def test():
    npm = tool("npm")
    run([npm, "test"], cwd=ROOT / "backend")
    run([npm, "run", "build"], cwd=ROOT / "frontend")
    info("Pruebas y compilación correctas.")


URL_APP = "http://localhost:5173"


def docker_activo(docker_bin):
    return subprocess.run([docker_bin, "info"], capture_output=True).returncode == 0


def esperar_app(segundos=600):
    """Espera a que el frontend y el backend respondan (la primera vez tarda en descargar e instalar)."""
    limite = time.time() + segundos
    while time.time() < limite:
        try:
            with urllib.request.urlopen(f"{URL_APP}/api/v1/ping", timeout=3) as respuesta:
                if respuesta.status == 200:
                    return True
        except Exception:
            pass
        print(".", end="", flush=True)
        time.sleep(3)
    return False


def docker():
    crear_env()
    docker_bin = tool("docker")
    if not docker_activo(docker_bin):
        fail("Docker no está en ejecución. Abre Docker Desktop, espera a que diga 'Engine running' y vuelve a intentarlo.")
    # En segundo plano (-d): los contenedores siguen corriendo aunque se cierre esta terminal.
    run([docker_bin, "compose", "up", "--build", "-d"])
    info("Esperando a que Proveo esté listo (la primera vez puede tardar varios minutos)")
    if not esperar_app():
        print()
        fail("Proveo no respondió a tiempo. Revisa los mensajes con: docker compose logs")
    print()
    info(f"Proveo está listo: abre {URL_APP}")
    info("Cuentas de prueba: cliente@proveo.mx, proveedor@proveo.mx, admin@proveo.mx · contraseña Proveo2026!")
    info("Para apagarlo: python scripts/proveo.py detener   (o: docker compose down)")


def detener():
    run([tool("docker"), "compose", "down"])
    info("Contenedores apagados. Los datos se conservan; vuelve a levantarlo con: python scripts/proveo.py docker")


def todo():
    setup()
    db()
    dev()


COMANDOS = {"setup": setup, "db": db, "dev": dev, "test": test, "docker": docker, "detener": detener, "todo": todo}

if __name__ == "__main__":
    if len(sys.argv) == 1:
        docker()
        sys.exit(0)
    if len(sys.argv) != 2 or sys.argv[1] not in COMANDOS:
        print(__doc__)
        sys.exit(1)
    COMANDOS[sys.argv[1]]()
