import {z} from 'zod';

async function fetchEventData(url: string) {
	const response = await fetch(url);
	if (!response.ok)
		throw new Error(`EQ Timing request failed: ${response.status}`);
	return response.json();
}

export async function getEventName(apiBaseUrl: string, eventId: number) {
	const data = await fetchEventData(`${apiBaseUrl}/api/Event/${eventId}`);
	return z.object({Navn: z.string().min(1)}).parse(data).Navn;
}

export async function getEventSignups(apiBaseUrl: string, eventId: number) {
	const data = await fetchEventData(`${apiBaseUrl}/api/Startlist/${eventId}/0`);
	return z.object({TotalItems: z.number().int().nonnegative()}).parse(data)
		.TotalItems;
}
