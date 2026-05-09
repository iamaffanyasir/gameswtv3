Simple backend for GamesWT (XAMPP)

Placement:
- Copy the `php` folder into your XAMPP htdocs directory, for example `C:\xampp\htdocs\gameswt_api`.

Database:
- Import the SQL file at `backend/sql/create_db.sql` using phpMyAdmin or the mysql CLI to create the `gameswt` database and tables.

Endpoints (JSON API):
- `POST /register.php` { name, email, password } -> creates user and sets PHP session
- `POST /login.php` { email, password } -> logs in and sets PHP session
- `POST /logout.php` -> clears session
- `GET /me.php` -> returns current session user or null
- `POST /subscribe.php` { game_id (optional) } -> requires session, creates subscription row

Notes:
- Default DB credentials use XAMPP defaults: user `root` with empty password. Edit `config.php` if needed.
- CORS is set to allow all origins for local development. Restrict in production.
- Passwords are hashed using PHP `password_hash`.
