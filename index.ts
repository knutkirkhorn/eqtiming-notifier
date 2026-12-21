import {Database} from 'bun:sqlite';
import {parseConfig} from './config';
import {
	createTable,
	getWatchingEvents,
	previewEventIds,
	updateEventSignups,
	watchEvent,
} from './database';
import {sendNewSignupDiscordMessage} from './discord-messaging';
import {getEventName, getEventSignups} from './eqtiming';

export async function main(
	arguments_ = Bun.argv.slice(2),
	environment: Record<string, string | undefined> = Bun.env,
	filename = './data.db',
) {
	const {eventIds, apiBaseUrl, webhookUrl} = parseConfig(
		arguments_,
		environment,
	);
	if (!webhookUrl) {
		const savedIds = (await Bun.file(filename).exists())
			? previewEventIds(filename)
			: [];
		const ids = new Set([...savedIds, ...eventIds]);
		console.log(
			`Dry run: event IDs to check: ${[...ids].join(', ') || 'none'}`,
		);
		return;
	}

	const database = new Database(filename);
	try {
		createTable(database);
		const savedEvents = getWatchingEvents(database);
		const savedIds = new Set(savedEvents.map(event => event.eventId));
		for (const eventId of new Set(eventIds)) {
			if (savedIds.has(eventId)) continue;

			const name = await getEventName(apiBaseUrl, eventId);
			const signups = await getEventSignups(apiBaseUrl, eventId);
			watchEvent(database, {eventId, name, signups});
			console.log(
				`Started watching event ${name} (${eventId}) with ${signups} signups.`,
			);
		}

		for (const {eventId, name, signups} of savedEvents) {
			const current = await getEventSignups(apiBaseUrl, eventId);
			if (current === signups) continue;

			const change = current - signups;
			console.log(`Event ${name} has ${change} new signups.`);
			await sendNewSignupDiscordMessage(
				webhookUrl,
				`${apiBaseUrl}/${eventId}`,
				name,
				change,
			);
			updateEventSignups(database, eventId, current);
		}
	} finally {
		database.close();
	}
}

if (import.meta.main) {
	try {
		await main();
	} catch (error) {
		console.error(error);
		// eslint-disable-next-line unicorn/no-process-exit
		process.exit(1);
	}
}
