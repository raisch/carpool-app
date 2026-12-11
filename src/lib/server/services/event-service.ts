import type { EventDetailsDto, EventSummaryDto } from '#lib/domain/types';
import type { CurrentUser } from '../identity';
import type { EventRepository } from '../repositories/contracts';

export class EventService {
	constructor(private readonly repository: EventRepository) {}

	listAllEvents(): Promise<EventSummaryDto[]> {
		return this.repository.listAll();
	}
	listActiveEvents(): Promise<EventSummaryDto[]> {
		return this.repository.listPublished();
	}

	getEvent(
		eventId: string,
		currentUser: CurrentUser | null
	): Promise<EventDetailsDto | null> {
		return this.repository.getDetails(eventId, currentUser);
	}
	getPublishedEvent(
		eventId: string,
		currentUser: CurrentUser | null
	): Promise<EventDetailsDto | null> {
		return this.repository.getPublishedDetails(eventId, currentUser);
	}
}
