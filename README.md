# eqtiming-notifier

Check EQ Timing signup counts once and notify Discord when they change. Run the notifier periodically with cron.

## Configuration

Copy [.env.example](.env.example) to `.env` and set `DISCORD_WEBHOOK_URL` for live runs. Use unquoted values for Docker. Set `WATCHING_EVENT_IDS` to a comma-separated list of event IDs, or pass one ID on the command line. `API_BASE_URL` defaults to `https://live.eqtiming.com`.

The first check stores the current signup count in `data.db` without sending a message. Later runs check all saved events, even if you remove their IDs from the environment. Keep your existing database when upgrading.

## Docker

Build the image and preview an event offline without credentials.

```sh
docker build -t eqtiming-notifier .
docker run --rm --network none eqtiming-notifier --dry-run 12345
```

**Update existing cron jobs before deploying.** The image excludes `.env` and `data.db`. Pass the environment file at runtime and mount the database at the same path as before.

```sh
touch data.db
docker run --rm --env-file "$PWD/.env" \
  -v "$PWD/data.db:/usr/src/app/data.db" eqtiming-notifier
```

For example, run daily at 10:13 with the following crontab entry. Replace `/path/to/eqtiming-notifier` with your project directory.

```sh
13 10 * * * cd /path/to/eqtiming-notifier && docker run --rm --env-file .env -v "$PWD/data.db:/usr/src/app/data.db" eqtiming-notifier
```

## Local development

Use Bun 1.5.0 to run from source or compile a standalone executable.

```sh
bun ci
bun run start --dry-run 12345
bun test
bun run build:aot
./bin/eqtiming-notifier --dry-run 12345
```

On Windows, use `bin\eqtiming-notifier.exe`. Both versions read `.env` and `data.db` from the working directory. `--dry-run` lists saved and configured event IDs without network requests or database changes. Omit the flag for a live check.
