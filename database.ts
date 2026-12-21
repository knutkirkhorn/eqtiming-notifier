import {Database} from 'bun:sqlite';

type WatchingEvent = {
	eventId: number;
	name: string;
	signups: number;
};

export function getWatchingEvents(database: Database): WatchingEvent[] {
	const query =
		'SELECT event_id AS eventId, name, signups FROM watching_events';
	return database.query<WatchingEvent, []>(query).all();
}

export function previewEventIds(filename: string) {
	const database = new Database(filename, {readonly: true});
	try {
		const table = database
			.query(
				"SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'watching_events'",
			)
			.get();
		return table ? getWatchingEvents(database).map(event => event.eventId) : [];
	} finally {
		database.close();
	}
}

export function createTable(database: Database) {
	database.run(`CREATE TABLE IF NOT EXISTS watching_events (
		event_id INTEGER PRIMARY KEY AUTOINCREMENT,
		name TEXT NOT NULL,
		signups INTEGER NOT NULL
	)`);
}

export function watchEvent(database: Database, event: WatchingEvent) {
	database.run(
		'INSERT INTO watching_events (event_id, name, signups) VALUES (?, ?, ?)',
		[event.eventId, event.name, event.signups],
	);
}

export function updateEventSignups(
	database: Database,
	eventId: number,
	signups: number,
) {
	database.run('UPDATE watching_events SET signups = ? WHERE event_id = ?', [
		signups,
		eventId,
	]);
}
