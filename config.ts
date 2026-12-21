import {z} from 'zod';

const eventIdSchema = z
	.string()
	.trim()
	.regex(/^\d+$/, 'Expected a positive integer event ID')
	.transform(Number)
	.pipe(z.number().int().positive().safe());

export function parseConfig(
	arguments_: string[],
	environment: Record<string, string | undefined>,
) {
	const dryRun = arguments_[0] === '--dry-run';
	const positional = dryRun ? arguments_.slice(1) : arguments_;
	if (positional.length > 1)
		throw new Error('Usage: eqtiming-notifier [--dry-run] [event-id]');

	const ids = environment.WATCHING_EVENT_IDS?.trim();
	const eventIds = z
		.array(eventIdSchema)
		.parse([...positional, ...(ids ? ids.split(',') : [])]);
	const {API_BASE_URL: apiBaseUrl} = z
		.object({
			API_BASE_URL: z.string().url().default('https://live.eqtiming.com'),
		})
		.parse(environment);
	const webhookUrl = dryRun
		? undefined
		: z.object({DISCORD_WEBHOOK_URL: z.string().url()}).parse(environment)
				.DISCORD_WEBHOOK_URL;
	return {eventIds, apiBaseUrl, webhookUrl};
}
