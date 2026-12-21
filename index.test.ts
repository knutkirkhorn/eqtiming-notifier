import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {Database} from 'bun:sqlite';
import {afterEach, beforeEach, expect, mock, spyOn, test} from 'bun:test';
import {main} from './index';

let directory: string;
let filename: string;

beforeEach(() => {
	directory = mkdtempSync(path.join(tmpdir(), 'eqtiming-'));
	filename = path.join(directory, 'data.db');
});

afterEach(() => {
	mock.restore();
	rmSync(directory, {recursive: true, force: true});
});

function seedDatabase() {
	const database = new Database(filename);
	database.run(`CREATE TABLE watching_events (
		event_id INTEGER PRIMARY KEY AUTOINCREMENT,
		name VARCHAR(255) NOT NULL,
		signups INTEGER NOT NULL
	)`);
	database.run("INSERT INTO watching_events VALUES (42, 'Test race', 10)");
	database.close();
}

test('previews events offline without a webhook or a database', async () => {
	const log = spyOn(console, 'log');
	await main(['--dry-run', '42'], {WATCHING_EVENT_IDS: '42, 43'}, filename);
	expect(log).toHaveBeenCalledWith('Dry run: event IDs to check: 42, 43');
	expect(await Bun.file(filename).exists()).toBe(false);
});

test('includes previously watched events without changing the database', async () => {
	seedDatabase();
	const before = await Bun.file(filename).bytes();
	const log = spyOn(console, 'log');
	await main(['--dry-run'], {WATCHING_EVENT_IDS: '43'}, filename);
	expect(log).toHaveBeenCalledWith('Dry run: event IDs to check: 42, 43');
	expect(await Bun.file(filename).bytes()).toEqual(before);
});

test('rejects invalid event IDs and extra arguments', async () => {
	await expect(main(['--dry-run', '42abc'], {}, filename)).rejects.toThrow();
	await expect(
		main(['--dry-run'], {WATCHING_EVENT_IDS: '42,0'}, filename),
	).rejects.toThrow();
	await expect(main(['--dry-run', '42', '43'], {}, filename)).rejects.toThrow(
		'Usage',
	);
});

test('requires a webhook for live runs', async () => {
	await expect(main([], {}, filename)).rejects.toThrow('DISCORD_WEBHOOK_URL');
	expect(await Bun.file(filename).exists()).toBe(false);
});

function startServer() {
	const messages: unknown[] = [];
	const state = {signups: 10, webhookStatus: 204};
	const server = Bun.serve({
		hostname: '127.0.0.1',
		port: 0,
		async fetch(request) {
			const {pathname} = new URL(request.url);
			if (pathname === '/api/Event/42')
				return Response.json({Navn: 'Test race'});
			if (pathname === '/api/Startlist/42/0')
				return Response.json({TotalItems: state.signups});
			if (pathname === '/webhook' && request.method === 'POST') {
				messages.push(await request.json());
				return new Response(undefined, {status: state.webhookStatus});
			}
			return new Response(undefined, {status: 404});
		},
	});
	const environment = {
		API_BASE_URL: server.url.origin,
		DISCORD_WEBHOOK_URL: new URL('/webhook', server.url).href,
	};
	return {environment, messages, state, server};
}

test('records a baseline and sends each signup change only once', async () => {
	const {environment, messages, state, server} = startServer();
	try {
		await main(['42'], {...environment, WATCHING_EVENT_IDS: '42'}, filename);
		await main([], environment, filename);
		expect(messages).toHaveLength(0);
		state.signups = 13;
		await main([], environment, filename);
		await main([], environment, filename);
		expect(messages).toEqual([
			{
				embeds: [
					{
						title: 'New event signups',
						fields: [
							{name: 'Event', value: 'Test race'},
							{name: 'New signups', value: '3'},
							{
								name: 'Go to event',
								value: `[View event here](${environment.API_BASE_URL}/42#contestants)`,
							},
						],
					},
				],
			},
		]);
	} finally {
		server.stop(true);
	}
});

test('retries a failed notification from an existing database on the next run', async () => {
	seedDatabase();
	const {environment, messages, state, server} = startServer();
	try {
		state.signups = 11;
		state.webhookStatus = 503;
		await expect(main([], environment, filename)).rejects.toThrow(
			'Discord webhook failed: 503',
		);
		state.webhookStatus = 204;
		await main([], environment, filename);
		expect(messages).toHaveLength(2);
		expect(messages[1]).toEqual(messages[0]);
	} finally {
		server.stop(true);
	}
});
