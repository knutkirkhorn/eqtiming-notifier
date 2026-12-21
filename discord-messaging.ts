export async function sendNewSignupDiscordMessage(
	webhookUrl: string,
	eventUrl: string,
	eventName: string,
	numberOfNewSignups: number,
) {
	const embed = {
		title: 'New event signups',
		fields: [
			{name: 'Event', value: eventName},
			{name: 'New signups', value: numberOfNewSignups.toString()},
			{
				name: 'Go to event',
				value: `[View event here](${eventUrl}#contestants)`,
			},
		],
	};

	const response = await fetch(webhookUrl, {
		method: 'POST',
		headers: {'Content-Type': 'application/json'},
		body: JSON.stringify({embeds: [embed]}),
	});
	if (!response.ok)
		throw new Error(`Discord webhook failed: ${response.status}`);
}
