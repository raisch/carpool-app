# Carpool Application Use Cases

## 1. Purpose and scope

This document defines the externally observable use cases for the Carpool
application. It is derived from [design.md](./design.md) and describes the
capabilities available to the three supported application roles:
`rider`, `driver`, and `admin`.

The document uses a conventional use-case format:

- **Primary actor**: the role initiating the use case.
- **Supporting actors**: systems or roles that participate in the use case.
- **Goal**: the outcome the actor is trying to achieve.
- **Trigger**: the event that starts the use case.
- **Preconditions**: facts that must already be true.
- **Postconditions**: facts that are true after successful completion.
- **Main success scenario**: the normal step-by-step flow.
- **Alternate and exception flows**: valid variations, failures, and rejected
  actions.

Authentication is owned by the WordPress integration boundary. The Carpool
application receives an authenticated `CurrentUser` identity and applies its
own role and ownership checks. The application does not implement login,
signup, password management, or WordPress JWT handling.

## 2. Actors

### 2.1 Human actors

| Actor | Description | Authorization scope |
|---|---|---|
| **Rider** | A team member who needs to view events and record their own transportation decisions. | May view published events and manage only their own transportation decisions. |
| **Driver** | A team member assigned as the primary driver of a vehicle. | Has rider permissions plus scoped access to their own vehicle and riders on trip rides assigned to that vehicle. |
| **Admin** | A Carpool administrator responsible for event operations and fleet coordination. | Has all rider capabilities plus global event, trip, vehicle, assignment, rider-management, print, and export capabilities. |

### 2.2 Supporting actors

| Supporting actor | Responsibility |
|---|---|
| **WordPress integration boundary** | Authenticates the person and establishes the Carpool identity/session boundary. |
| **Carpool application** | Enforces role, ownership, validation, capacity, lifecycle, and authorization rules. |
| **Directus/PostgreSQL data store** | Persists normalized Carpool data and enforces configured constraints. |
| **Identity/profile provider** | Supplies the minimum user profile fields needed for display, role checks, driver selection, and permitted contact affordances. |

## 3. Authorization model

The following matrix is the authoritative capability summary.

| Capability | Rider | Driver | Admin |
|---|:---:|:---:|:---:|
| View published active events | Yes | Yes | Yes |
| View event transportation options | Yes | Yes | Yes |
| Create, change, or clear own transportation decisions | Yes | Yes | Yes |
| View own transportation status | Yes | Yes | Yes |
| View own vehicle details | No | Yes | Yes |
| Edit own vehicle details | No | Yes | Yes |
| Create vehicles | No | No | Yes |
| Delete or archive vehicles | No | No | Yes |
| Change a vehicle’s primary driver | No | No | Yes |
| Assign vehicles to trips | No | No | Yes |
| View riders on own vehicle’s assigned trip rides | No | Yes | Yes |
| Add/remove riders on own vehicle’s assigned trip rides | No | Yes | Yes |
| Move riders between rides on own vehicle | No | Yes | Yes |
| Move riders to another vehicle | No | No | Yes |
| Create, edit, publish, archive, or delete events | No | No | Yes |
| Create, edit, publish, archive, or delete trips | No | No | Yes |
| View all vehicles | No | No | Yes |
| View event rider lists | No | No | Yes |
| Print event rider lists | No | No | Yes |
| Export event data | No | No | Yes |

The UI may hide controls that a role cannot use, but hiding is never an
authorization mechanism. Every page, action, API route, service operation, and
data-store write must enforce the same role and ownership rule server-side.

## 4. Domain terminology

| Term | Definition |
|---|---|
| **Event** | A carpool event with a name, description, date range, location, and lifecycle status. |
| **Trip** | A directional transportation opportunity belonging to an event. A trip is either `outbound` or `return`. |
| **Vehicle** | A transportation resource with a name, type, seat capacity, and one `primary_driver_id`. |
| **Trip ride** | The assignment of one vehicle to one trip. A vehicle may not be assigned to the same trip more than once. |
| **Rider assignment** | The relationship between a user and a trip ride. A user may have at most one ride assignment per event direction. |
| **Transportation decision** | An explicit `ride` or `opt_out` decision for one user, one event, and one direction. |
| **Published event/trip** | Content eligible for normal member viewing and selection. Draft and archived content is not shown in the member event list. |
| **Own vehicle** | A vehicle whose `primary_driver_id` equals the authenticated driver’s user ID. |

## 5. Global business rules

These rules apply across all use cases.

| Rule ID | Rule |
|---|---|
| BR-001 | Only authenticated identities may access event data or protected application operations. |
| BR-002 | Supported roles are `rider`, `driver`, and `admin`. |
| BR-003 | A user may have no more than one selected ride for a given event direction. |
| BR-004 | A transportation registration is complete only when the user has a decision for both directions: a ride selection or an explicit opt-out. |
| BR-005 | A user may join only a published trip ride with available capacity. |
| BR-006 | A user may not join the same trip ride more than once. |
| BR-007 | A vehicle may not be assigned to the same trip more than once. |
| BR-008 | A vehicle’s rider count may not exceed its seat capacity. |
| BR-009 | Concurrent reservations must be serialized or rejected with a conflict; capacity must never become negative. |
| BR-010 | Removing or deleting a vehicle, trip, or event must not leave orphaned assignments, rider relationships, or decisions. |
| BR-011 | Drivers may modify only their own vehicle and the riders on trip rides assigned to that vehicle. |
| BR-012 | Drivers may not change their vehicle’s primary driver, assign vehicles to trips, or perform global administrative operations. |
| BR-013 | Only admins may create, delete, archive, or assign vehicles. |
| BR-014 | Only admins may create, edit, publish, archive, or delete events and trips. |
| BR-015 | Explicit opt-out is distinct from an undecided state. |
| BR-016 | Contact fields are displayed only when permitted by the approved identity and privacy policy. |
| BR-017 | Backend failures are reported explicitly and never converted into empty or success-shaped responses. |

## 6. Shared use cases

### UC-001: Establish an authenticated Carpool session

| Field | Detail |
|---|---|
| **Primary actor** | Rider, driver, or admin |
| **Supporting actors** | WordPress integration boundary, Carpool application |
| **Goal** | Enter Carpool with an authenticated identity that the application can authorize. |
| **Trigger** | The actor completes the approved WordPress-to-Carpool launch flow or opens Carpool with an existing valid session. |
| **Preconditions** | The actor has a valid WordPress identity; the integration boundary is configured; the Carpool session is valid or a new launch is initiated. |
| **Postconditions** | The Carpool application has a current user identity and role available for server-side authorization. |

#### Main success scenario

1. The actor starts the approved WordPress-to-Carpool handoff.
2. The integration boundary supplies the Carpool application with the approved identity.
3. Carpool establishes or resolves the authenticated session.
4. Carpool reads the current user’s role and permitted profile fields.
5. Carpool redirects the actor to the normal application route.
6. The application displays only capabilities allowed for the actor’s role.

#### Alternate and exception flows

- **A1: No identity is configured.** Carpool returns an explicit integration
  configuration state and does not query event data.
- **A2: The actor is unauthenticated.** Carpool shows the sign-in-required
  notice and does not render or query the event list.
- **A3: The identity is inactive.** Carpool refuses to establish a launch
  session.
- **A4: The session is expired or revoked.** Carpool clears or ignores the
  session and requires the actor to launch again.
- **A5: A backend failure occurs.** Carpool reports an explicit integration
  error with a safe message and records a redacted diagnostic.

#### Business rules and traceability

Applies BR-001, BR-002, BR-016, and BR-017. This use case is specified in
[design.md §2](./design.md#2-product-model) and the WordPress integration
design.

### UC-002: Access the Carpool landing page

| Field | Detail |
|---|---|
| **Primary actor** | Rider, driver, or admin |
| **Supporting actors** | Carpool application, Directus/PostgreSQL data store |
| **Goal** | See the active published events available to the authenticated team member. |
| **Trigger** | The actor navigates to `/`. |
| **Preconditions** | The actor has an authenticated active identity. |
| **Postconditions** | The actor sees the active event list, an empty state, or an explicit recoverable error. |

#### Main success scenario

1. Carpool resolves the actor’s current identity.
2. Carpool verifies that the identity is authenticated and active.
3. Carpool queries only published active events.
4. Carpool renders each event’s name, description, dates, location, and
   transportation link.
5. If the actor is an admin, Carpool renders the event edit action.
6. If the actor is a rider or driver, Carpool does not render admin actions.

#### Alternate and exception flows

- **A1: No active events exist.** The application displays “No active carpool
  events” as a normal empty state.
- **A2: The event repository fails.** The application displays an error and
  retry action; it does not display an empty list.
- **A3: The actor is unauthenticated.** The application displays the identity
  notice and does not query or render event data.

#### Business rules and traceability

Applies BR-001, BR-014, and BR-017. See [design.md §3.1](./design.md#31-event-list).

### UC-003: View event transportation options

| Field | Detail |
|---|---|
| **Primary actor** | Rider, driver, or admin |
| **Supporting actors** | Carpool application, Directus/PostgreSQL data store, identity/profile provider |
| **Goal** | Understand the event schedule, available transportation, capacity, and current decision status. |
| **Trigger** | The actor selects an event from the landing page or opens its canonical URL. |
| **Preconditions** | The actor is authenticated; the event exists and is published. |
| **Postconditions** | The actor sees event metadata, both directional sections, eligible trip rides, capacity, and their own status. |

#### Main success scenario

1. The actor opens `/events/[eventId]`.
2. Carpool verifies the actor’s identity and access.
3. Carpool loads the event metadata.
4. Carpool loads outbound and return trips.
5. Carpool loads assigned vehicles, drivers, rider counts, and remaining seats.
6. Carpool loads the actor’s current transportation decisions.
7. Carpool renders outbound and return options independently.
8. Carpool indicates whether each direction is selected, opted out, or undecided.

#### Alternate and exception flows

- **A1: The event does not exist.** Carpool returns a not-found outcome.
- **A2: The event is draft or archived.** Carpool does not expose it through
  the published member flow.
- **A3: A trip has no assigned vehicles.** The direction remains visible with a
  clear no-options state.
- **A4: Contact display is not permitted.** The application omits or masks
  contact fields.
- **A5: Data loading fails.** The application reports the failure and offers a
  retry without fabricating capacity or rider data.

#### Business rules and traceability

Applies BR-001, BR-005, BR-016, and BR-017. See
[design.md §3.2](./design.md#32-event-details-and-transportation-status).

### UC-004: Sign out of Carpool

| Field | Detail |
|---|---|
| **Primary actor** | Rider, driver, or admin |
| **Supporting actors** | Carpool application, WordPress integration boundary |
| **Goal** | End the current Carpool session and prevent subsequent access through that session. |
| **Trigger** | The actor selects the sign-out action. |
| **Preconditions** | A Carpool session exists. |
| **Postconditions** | The session is revoked or cleared and protected routes require authentication again. |

#### Main success scenario

1. The actor selects sign out.
2. Carpool validates the request under the approved CSRF policy.
3. Carpool revokes or clears the current session.
4. Carpool clears the browser session cookie.
5. Carpool redirects the actor to the integration or sign-in-required state.

#### Alternate and exception flows

- **A1: The session is already invalid.** Carpool clears the cookie and returns
  the same safe signed-out state.
- **A2: The request fails CSRF validation.** Carpool rejects the request and
  leaves the session unchanged.

#### Business rules and traceability

Applies BR-001 and the approved CSRF/session policy.

## 7. Rider use cases

### UC-101: Review personal transportation status

| Field | Detail |
|---|---|
| **Primary actor** | Rider |
| **Supporting actors** | Carpool application, Directus/PostgreSQL data store |
| **Goal** | Determine whether the rider has made a complete transportation decision for an event. |
| **Trigger** | The rider opens an event or refreshes the event page. |
| **Preconditions** | The rider is authenticated and the event is published. |
| **Postconditions** | The rider sees their outbound and return status as a selected ride, opt-out, or undecided. |

#### Main success scenario

1. The rider opens the event workspace.
2. Carpool loads only the rider’s own decisions and assignments for that event.
3. Carpool displays each direction independently.
4. Carpool shows a completion message when both directions are decided.
5. Carpool shows an actionable missing-decision warning when either direction
   is undecided.

#### Alternate and exception flows

- **A1: The rider has no decisions.** Both directions are shown as undecided.
- **A2: The rider selected one direction and opted out of the other.** The
  registration is complete and both statuses are displayed.
- **A3: A previous ride is no longer available.** Carpool marks the status as
  requiring review and prevents silent continuation with stale capacity.

#### Business rules and traceability

Applies BR-003, BR-004, and BR-015.

### UC-102: Select transportation for both directions

| Field | Detail |
|---|---|
| **Primary actor** | Rider |
| **Supporting actors** | Carpool application, Directus/PostgreSQL data store |
| **Goal** | Reserve one outbound ride and one return ride for an event. |
| **Trigger** | The rider chooses an available vehicle for each direction and submits the form. |
| **Preconditions** | The rider is authenticated; the event and selected trip rides are published; each selected ride has available capacity. |
| **Postconditions** | The rider has one `ride` decision per direction and one corresponding rider assignment per direction. |

#### Main success scenario

1. The rider selects one outbound vehicle.
2. The rider selects one return vehicle.
3. The UI shows the selected states and remaining capacity.
4. The rider submits both decisions in one action.
5. Carpool validates both direction payloads.
6. Carpool verifies event, trip, ride, identity, and capacity state.
7. Carpool atomically replaces the rider’s prior decisions and assignments.
8. Carpool returns the normalized two-direction status.
9. The UI refreshes the event state and announces success.

#### Alternate and exception flows

- **A1: One direction is not selected.** The form requires either a ride or
  explicit opt-out for that direction.
- **A2: A selected vehicle becomes full.** Carpool rejects the update with a
  conflict and refreshes current capacity; no partial decision is saved.
- **A3: A selected ride is unpublished or removed.** Carpool rejects the stale
  selection and asks the rider to choose again.
- **A4: A duplicate assignment is submitted.** Carpool preserves one
  assignment and reports the resulting status without creating a duplicate.
- **A5: The save fails.** The UI reports failure and reloads server state rather
  than assuming success.

#### Business rules and traceability

Applies BR-003 through BR-009 and BR-015. See
[design.md §3.2–3.3](./design.md#32-event-details-and-transportation-status).

### UC-103: Opt out of transportation for a direction

| Field | Detail |
|---|---|
| **Primary actor** | Rider |
| **Supporting actors** | Carpool application, Directus/PostgreSQL data store |
| **Goal** | Explicitly state that transportation is not needed in one direction. |
| **Trigger** | The rider selects the opt-out control for outbound, return, or both directions and submits. |
| **Preconditions** | The rider is authenticated and the event is available. |
| **Postconditions** | The selected direction has an explicit `opt_out` decision and no rider assignment for that direction. |

#### Main success scenario

1. The rider chooses “I do not need transportation” for a direction.
2. The UI marks that direction as opted out.
3. The rider chooses a ride or opt-out for the other direction.
4. The rider submits the complete two-direction form.
5. Carpool validates that the opt-out direction has no ride identifier.
6. Carpool removes any previous assignment for that direction.
7. Carpool persists the explicit opt-out decision atomically.
8. Carpool refreshes the event status.

#### Alternate and exception flows

- **A1: The rider submits an opt-out without deciding the other direction.**
  Carpool rejects the incomplete request.
- **A2: The rider changes from opt-out to a ride.** Carpool validates capacity
  and creates the new assignment as part of the complete update.
- **A3: The rider changes from a ride to opt-out.** Carpool removes the rider
  assignment and retains the explicit opt-out decision.

#### Business rules and traceability

Applies BR-003, BR-004, BR-008, and BR-015.

### UC-104: Change or clear a transportation decision

| Field | Detail |
|---|---|
| **Primary actor** | Rider |
| **Supporting actors** | Carpool application, Directus/PostgreSQL data store |
| **Goal** | Correct or remove a previously recorded transportation choice. |
| **Trigger** | The rider selects a different ride, changes a ride to opt-out, or clears a decision. |
| **Preconditions** | The rider is authenticated and has access to the event. |
| **Postconditions** | The server reflects the rider’s new complete two-direction status and removes obsolete assignments. |

#### Main success scenario

1. The rider opens an event with existing decisions.
2. The rider changes one direction.
3. The rider supplies a valid decision for both directions.
4. Carpool loads the current assignments and capacities.
5. Carpool removes obsolete relationships.
6. Carpool creates the replacement decisions and assignments.
7. Carpool commits the operation atomically.
8. Carpool returns and displays the refreshed status.

#### Alternate and exception flows

- **A1: The rider clears a ride without selecting opt-out.** The direction
  becomes undecided and the form requires a replacement decision before
  registration is complete.
- **A2: The replacement ride is full.** Carpool rejects the update without
  removing the existing valid assignment.
- **A3: The request is stale.** Carpool returns a conflict and refreshes the
  rider’s current state.

#### Business rules and traceability

Applies BR-003, BR-004, BR-008, BR-009, and BR-015.

## 8. Driver use cases

### UC-201: View the driver’s own vehicle

| Field | Detail |
|---|---|
| **Primary actor** | Driver |
| **Supporting actors** | Carpool application, Directus/PostgreSQL data store |
| **Goal** | Review the vehicle the driver owns and its assigned trip rides. |
| **Trigger** | The driver opens the vehicle management surface or vehicle details route. |
| **Preconditions** | The driver is authenticated with `role = driver` or `role = admin`; the requested vehicle is owned by the driver unless the actor is an admin. |
| **Postconditions** | The driver sees permitted vehicle details, assignments, capacity, and associated riders. |

#### Main success scenario

1. The driver opens `/vehicles` or their vehicle detail route.
2. Carpool verifies the driver role.
3. Carpool verifies `vehicle.primary_driver_id === currentUser.id`.
4. Carpool loads the vehicle and its trip rides.
5. Carpool loads riders only for those assigned trip rides.
6. Carpool displays capacity and current rider counts.

#### Alternate and exception flows

- **A1: The driver requests another driver’s vehicle.** Carpool returns
  `403` and does not disclose vehicle or rider data.
- **A2: The vehicle does not exist.** Carpool returns `404`.
- **A3: The driver has no assigned vehicle.** Carpool shows an empty state and
  does not expose global vehicle management.

#### Business rules and traceability

Applies BR-011, BR-012, and BR-016. See
[design.md §3.6](./design.md#36-vehicle-administration).

### UC-202: Edit the driver’s own vehicle details

| Field | Detail |
|---|---|
| **Primary actor** | Driver |
| **Supporting actors** | Carpool application, Directus/PostgreSQL data store |
| **Goal** | Keep the driver’s vehicle name, type, and capacity accurate. |
| **Trigger** | The driver submits an edit to their own vehicle. |
| **Preconditions** | The driver is authenticated; the vehicle belongs to the driver; the submitted fields are present and valid. |
| **Postconditions** | The permitted vehicle fields are updated; ownership, primary driver, and trip assignments remain unchanged. |

#### Main success scenario

1. The driver opens the vehicle edit form.
2. The form displays name, vehicle type, and seat capacity.
3. The driver changes one or more permitted fields.
4. Carpool verifies role and vehicle ownership.
5. Carpool validates a positive integer seat capacity.
6. Carpool verifies that capacity is not below the current rider count.
7. Carpool persists the permitted fields.
8. The UI refreshes the vehicle and announces success.

#### Alternate and exception flows

- **A1: Capacity is zero, negative, or non-numeric.** Carpool rejects the
  request with field validation.
- **A2: Capacity is below current riders.** Carpool rejects the change and
  explains the required cleanup.
- **A3: The request attempts to change primary driver or trip assignment.**
  Carpool rejects the unauthorized fields.
- **A4: Ownership changed before save.** Carpool returns `403` and does not
  update the vehicle.

#### Business rules and traceability

Applies BR-008, BR-011, and BR-012.

### UC-203: View riders on an assigned trip ride

| Field | Detail |
|---|---|
| **Primary actor** | Driver |
| **Supporting actors** | Carpool application, Directus/PostgreSQL data store, identity/profile provider |
| **Goal** | Know which riders are assigned to the driver’s vehicle for a specific trip. |
| **Trigger** | The driver opens a trip ride from their vehicle details. |
| **Preconditions** | The driver is authenticated and owns the vehicle assigned to the trip ride. |
| **Postconditions** | The driver sees the permitted rider list, capacity, and contact affordances. |

#### Main success scenario

1. The driver selects one assigned trip ride.
2. Carpool verifies the vehicle’s primary driver relationship.
3. Carpool loads the event, trip, vehicle, capacity, and rider assignments.
4. Carpool loads only permitted rider profile fields.
5. Carpool displays rider names and permitted contact affordances.

#### Alternate and exception flows

- **A1: The trip ride is assigned to another vehicle.** Carpool returns `403`.
- **A2: A rider record is incomplete.** Carpool shows the available permitted
  identity fields and does not expose restricted data.
- **A3: The trip ride no longer exists.** Carpool returns `404` and refreshes
  the vehicle assignment list.

#### Business rules and traceability

Applies BR-011, BR-012, and BR-016.

### UC-204: Add a rider to the driver’s assigned trip ride

| Field | Detail |
|---|---|
| **Primary actor** | Driver |
| **Supporting actors** | Carpool application, Directus/PostgreSQL data store |
| **Goal** | Add a team member to a trip ride assigned to the driver’s own vehicle. |
| **Trigger** | The driver submits an add-rider action. |
| **Preconditions** | The driver owns the vehicle assigned to the target trip ride; the target user exists; capacity is available. |
| **Postconditions** | The rider is assigned exactly once to the target trip ride and the capacity count is updated. |

#### Main success scenario

1. The driver opens rider management for an assigned trip ride.
2. The driver selects a team member.
3. Carpool verifies driver ownership and target trip ride scope.
4. Carpool verifies that the user has no conflicting ride in the same event
   direction.
5. Carpool verifies available capacity.
6. Carpool creates the rider assignment.
7. Carpool returns the refreshed rider list and remaining capacity.

#### Alternate and exception flows

- **A1: The vehicle is full.** Carpool returns a conflict and does not add the
  rider.
- **A2: The rider is already assigned.** Carpool rejects the duplicate.
- **A3: The rider has a different assignment in the same direction.** Carpool
  rejects the conflict or requires an admin-managed move.
- **A4: The driver does not own the vehicle.** Carpool returns `403`.

#### Business rules and traceability

Applies BR-005 through BR-012.

### UC-205: Remove a rider from the driver’s assigned trip ride

| Field | Detail |
|---|---|
| **Primary actor** | Driver |
| **Supporting actors** | Carpool application, Directus/PostgreSQL data store |
| **Goal** | Remove a rider from a trip ride assigned to the driver’s own vehicle. |
| **Trigger** | The driver submits a remove-rider action. |
| **Preconditions** | The driver owns the vehicle assigned to the target trip ride; the rider is currently assigned. |
| **Postconditions** | The rider assignment is removed and capacity is available for another rider. |

#### Main success scenario

1. The driver selects a rider from the assigned trip ride.
2. The driver confirms removal.
3. Carpool verifies ownership and target scope.
4. Carpool removes the rider assignment.
5. Carpool refreshes the rider list and capacity.

#### Alternate and exception flows

- **A1: The rider is no longer assigned.** Carpool returns the current state
  without creating an error that hides the refreshed list.
- **A2: The driver does not own the vehicle.** Carpool returns `403`.
- **A3: The operation fails.** The rider remains assigned and the UI reports
  the failure explicitly.

#### Business rules and traceability

Applies BR-009, BR-011, and BR-012.

### UC-206: Move a rider between rides on the driver’s vehicle

| Field | Detail |
|---|---|
| **Primary actor** | Driver |
| **Supporting actors** | Carpool application, Directus/PostgreSQL data store |
| **Goal** | Move a rider between two trip rides assigned to the same vehicle. |
| **Trigger** | The driver submits a move-rider action. |
| **Preconditions** | Both source and destination rides are assigned to the driver’s own vehicle; the source rider exists; destination capacity is available. |
| **Postconditions** | The rider is assigned to the destination ride and removed from the source ride without a duplicate relationship. |

#### Main success scenario

1. The driver selects a rider and destination ride.
2. Carpool verifies the driver owns the vehicle for both rides.
3. Carpool verifies both rides belong to the permitted direction/event scope.
4. Carpool verifies destination capacity.
5. Carpool atomically moves the rider assignment.
6. Carpool returns both affected rider lists and capacities.

#### Alternate and exception flows

- **A1: The destination ride is full.** Carpool returns `409` and preserves the
  source assignment.
- **A2: The destination ride belongs to another vehicle.** Carpool returns
  `403`; only an admin may perform that move.
- **A3: Source or destination state changed concurrently.** Carpool returns a
  conflict and refreshes both rides.

#### Business rules and traceability

Applies BR-008 through BR-012.

## 9. Admin use cases

### UC-301: Create an event

| Field | Detail |
|---|---|
| **Primary actor** | Admin |
| **Supporting actors** | Carpool application, Directus/PostgreSQL data store |
| **Goal** | Create a Carpool event that can later be published for team members. |
| **Trigger** | The admin selects create event and submits the form. |
| **Preconditions** | The admin is authenticated with `role = admin`; required event fields are available. |
| **Postconditions** | A new event exists with a valid lifecycle status, normally `draft`. |

#### Main success scenario

1. The admin opens `/events/create`.
2. The admin enters name, description, start date, end date, location, and
   status.
3. Carpool verifies the admin role.
4. Carpool validates required fields and date ordering.
5. Carpool creates the event.
6. Carpool returns the event and links to trip management.

#### Alternate and exception flows

- **A1: Start date follows end date.** Carpool rejects the event.
- **A2: Required data is missing or exceeds limits.** Carpool reports field
  validation.
- **A3: The actor is a rider or driver.** Carpool returns `403` regardless of
  UI visibility.
- **A4: Persistence fails.** Carpool reports an explicit error and does not
  show a fabricated event.

#### Business rules and traceability

Applies BR-014 and BR-017. See [design.md §3.4](./design.md#34-event-administration).

### UC-302: Edit or change the lifecycle of an event

| Field | Detail |
|---|---|
| **Primary actor** | Admin |
| **Supporting actors** | Carpool application, Directus/PostgreSQL data store |
| **Goal** | Correct event details or control whether the event is visible to members. |
| **Trigger** | The admin saves changes to an event. |
| **Preconditions** | The admin is authenticated; the event exists; submitted values are valid. |
| **Postconditions** | Event fields and lifecycle status reflect the admin’s approved changes. |

#### Main success scenario

1. The admin opens the event edit route.
2. Carpool loads the event and current trip links.
3. The admin edits event fields or changes `draft`, `published`, or `archived`
   status.
4. Carpool verifies role and validates the data.
5. Carpool persists the changes.
6. Carpool refreshes the event and visibility state.

#### Alternate and exception flows

- **A1: The admin archives the event.** It is removed from the published
  landing page but remains available for administrative records.
- **A2: The admin attempts to publish invalid data.** Carpool rejects the
  transition until required fields are valid.
- **A3: The event was changed by another admin.** Carpool returns a conflict
  or requires the admin to reload before saving.

#### Business rules and traceability

Applies BR-014 and BR-017.

### UC-303: Delete an event

| Field | Detail |
|---|---|
| **Primary actor** | Admin |
| **Supporting actors** | Carpool application, Directus/PostgreSQL data store |
| **Goal** | Permanently remove an event when deletion is appropriate. |
| **Trigger** | The admin confirms the destructive delete action. |
| **Preconditions** | The admin is authenticated; the event exists; the admin has reviewed the destructive confirmation. |
| **Postconditions** | The event is deleted or the request is rejected without orphaning child data. |

#### Main success scenario

1. The admin selects delete.
2. Carpool presents a confirmation that deletion is destructive.
3. The admin confirms.
4. Carpool verifies the admin role.
5. Carpool checks trips, assignments, riders, and decisions.
6. Carpool deletes the event and cleans up permitted dependent data.
7. Carpool redirects to the event list with a success status.

#### Alternate and exception flows

- **A1: The admin cancels.** No data changes.
- **A2: Active dependent records prevent safe deletion.** Carpool rejects the
  deletion and explains whether archive or cleanup is required.
- **A3: The actor lacks admin permission.** Carpool returns `403`.

#### Business rules and traceability

Applies BR-010 and BR-014. Archiving is preferred for normal lifecycle
management.

### UC-304: Create or edit a trip

| Field | Detail |
|---|---|
| **Primary actor** | Admin |
| **Supporting actors** | Carpool application, Directus/PostgreSQL data store |
| **Goal** | Define a directional transportation opportunity for an event. |
| **Trigger** | The admin submits a trip form from event management. |
| **Preconditions** | The admin is authenticated; the parent event exists; trip fields are available. |
| **Postconditions** | A valid outbound or return trip exists with its lifecycle status. |

#### Main success scenario

1. The admin opens trip creation or edit from an event.
2. The admin chooses direction, destination, departure location, date, times,
   and lifecycle status.
3. Carpool verifies the admin role and parent event.
4. Carpool validates required fields and time/date relationships.
5. Carpool creates or updates the trip.
6. Carpool returns the trip and assignment controls.

#### Alternate and exception flows

- **A1: The trip has invalid or incomplete schedule data.** Carpool rejects
  the form with field-level errors.
- **A2: The parent event is missing or inaccessible.** Carpool returns `404`.
- **A3: The actor lacks admin permission.** Carpool returns `403`.

#### Business rules and traceability

Applies BR-014 and BR-017. See [design.md §3.5](./design.md#35-trip-administration).

### UC-305: Publish, archive, or delete a trip

| Field | Detail |
|---|---|
| **Primary actor** | Admin |
| **Supporting actors** | Carpool application, Directus/PostgreSQL data store |
| **Goal** | Control trip availability and safely retire obsolete trips. |
| **Trigger** | The admin changes trip status or confirms deletion. |
| **Preconditions** | The admin is authenticated; the trip exists. |
| **Postconditions** | The trip status changes, or the trip and dependent data are removed safely. |

#### Main success scenario

1. The admin selects publish, archive, or delete.
2. Carpool verifies the admin role.
3. For delete, Carpool requests explicit confirmation.
4. Carpool checks active vehicle and rider assignments.
5. Carpool applies the lifecycle change or safe cleanup.
6. Carpool refreshes the event transportation view.

#### Alternate and exception flows

- **A1: The trip has active riders.** Carpool requires cleanup or rejects
  deletion; it must not orphan rider records.
- **A2: The trip is archived.** It is excluded from normal member selection.
- **A3: The request is stale.** Carpool returns a conflict and reloads current
  trip state.

#### Business rules and traceability

Applies BR-005, BR-010, and BR-014.

### UC-306: Create a vehicle

| Field | Detail |
|---|---|
| **Primary actor** | Admin |
| **Supporting actors** | Carpool application, Directus/PostgreSQL data store, identity/profile provider |
| **Goal** | Add a vehicle to the Carpool fleet and assign its primary driver. |
| **Trigger** | The admin submits the create-vehicle form. |
| **Preconditions** | The admin is authenticated; vehicle fields and a valid driver profile are available. |
| **Postconditions** | A vehicle exists with a valid positive capacity and one primary driver. |

#### Main success scenario

1. The admin opens `/vehicles/create`.
2. The admin enters vehicle name, type, seat capacity, and primary driver.
3. Carpool verifies the admin role.
4. Carpool validates capacity and driver identity.
5. Carpool creates the vehicle.
6. Carpool displays the vehicle and available assignment actions.

#### Alternate and exception flows

- **A1: Capacity is invalid.** Carpool rejects the form.
- **A2: The selected driver is unavailable.** Carpool rejects the assignment.
- **A3: The actor is a driver or rider.** Carpool returns `403`.

#### Business rules and traceability

Applies BR-008, BR-013, and BR-016. See
[design.md §3.6](./design.md#36-vehicle-administration).

### UC-307: Edit or retire a vehicle

| Field | Detail |
|---|---|
| **Primary actor** | Admin |
| **Supporting actors** | Carpool application, Directus/PostgreSQL data store |
| **Goal** | Correct vehicle details, change ownership, or retire a vehicle safely. |
| **Trigger** | The admin saves vehicle changes or confirms retirement/deletion. |
| **Preconditions** | The admin is authenticated; the vehicle exists. |
| **Postconditions** | Vehicle details are updated, or the vehicle is archived/deleted without orphaning assignments or riders. |

#### Main success scenario

1. The admin opens the vehicle detail or edit route.
2. The admin changes permitted details, primary driver, status, or delete
   action.
3. Carpool verifies the admin role.
4. Carpool validates capacity against current riders.
5. Carpool handles trip assignments and dependent riders.
6. Carpool persists the update or safe retirement.
7. Carpool refreshes affected event and vehicle views.

#### Alternate and exception flows

- **A1: Capacity is reduced below current riders.** Carpool rejects the change
  or requires an explicit handled reassignment.
- **A2: Active trip assignments would be orphaned.** Carpool rejects deletion
  until assignments are removed or transferred.
- **A3: The admin cancels a destructive action.** No data changes.

#### Business rules and traceability

Applies BR-007, BR-008, BR-010, and BR-013.

### UC-308: Assign or unassign a vehicle to a trip

| Field | Detail |
|---|---|
| **Primary actor** | Admin |
| **Supporting actors** | Carpool application, Directus/PostgreSQL data store |
| **Goal** | Make a vehicle available for a particular outbound or return trip. |
| **Trigger** | The admin adds or removes a vehicle assignment. |
| **Preconditions** | The admin is authenticated; the trip and vehicle exist; the assignment is valid. |
| **Postconditions** | The trip ride exists or is removed without orphaning rider relationships. |

#### Main success scenario

1. The admin selects a trip and vehicle.
2. Carpool verifies the admin role.
3. Carpool verifies the vehicle is not already assigned to that trip.
4. Carpool creates the trip ride.
5. Carpool displays the vehicle and capacity in the event workspace.

#### Alternate and exception flows

- **A1: The vehicle is already assigned to the trip.** Carpool rejects the
  duplicate assignment.
- **A2: The admin removes an assignment with riders.** Carpool requires rider
  cleanup or transfer before removal.
- **A3: The trip or vehicle is not found.** Carpool returns `404`.

#### Business rules and traceability

Applies BR-007, BR-008, BR-010, and BR-013.

### UC-309: Manage riders globally

| Field | Detail |
|---|---|
| **Primary actor** | Admin |
| **Supporting actors** | Carpool application, Directus/PostgreSQL data store, identity/profile provider |
| **Goal** | Add, remove, or move riders across any event trip rides. |
| **Trigger** | The admin performs rider management from an event or trip ride. |
| **Preconditions** | The admin is authenticated; source and destination rides are within the selected event and direction. |
| **Postconditions** | Rider assignments reflect the admin’s action without duplicate or over-capacity relationships. |

#### Main success scenario

1. The admin opens an event rider or trip-ride management view.
2. The admin selects add, remove, or move.
3. Carpool verifies the admin role and event scope.
4. Carpool validates user, direction, duplicate, and capacity rules.
5. Carpool applies the assignment change atomically.
6. Carpool returns refreshed riders and capacity.

#### Alternate and exception flows

- **A1: Destination capacity is exhausted.** Carpool rejects the move with
  `409` and preserves the source assignment.
- **A2: The rider is already assigned in the direction.** Carpool rejects the
  duplicate or requires a move operation.
- **A3: The admin removes the last assignment.** The explicit transportation
  decision is updated according to the service contract rather than silently
  implying opt-out.

#### Business rules and traceability

Applies BR-003 through BR-010 and BR-013.

### UC-310: Print an event rider list

| Field | Detail |
|---|---|
| **Primary actor** | Admin |
| **Supporting actors** | Carpool application, Directus/PostgreSQL data store, browser print service |
| **Goal** | Produce a readable paper or print-preview list of riders for one event. |
| **Trigger** | The admin opens the event rider-list route and selects print. |
| **Preconditions** | The admin is authenticated; the event exists and is within the requested scope. |
| **Postconditions** | A print-friendly event-scoped representation is displayed. |

#### Main success scenario

1. The admin opens `/events/[eventId]/riders`.
2. Carpool verifies the admin role and event scope.
3. Carpool loads only the event’s trips, vehicles, and riders.
4. Carpool applies the approved contact-field privacy policy.
5. Carpool renders print CSS and stable rider groupings.
6. The admin prints or saves the browser print output.

#### Alternate and exception flows

- **A1: The event does not exist.** Carpool returns `404`.
- **A2: The actor is not an admin.** Carpool returns `403` without exposing
  rider data.
- **A3: No riders exist.** The print view shows a clear empty state.

#### Business rules and traceability

Applies BR-013, BR-016, and BR-017. See
[design.md §3.7–3.8](./design.md#37-rider-administration).

### UC-311: Export an event rider list

| Field | Detail |
|---|---|
| **Primary actor** | Admin |
| **Supporting actors** | Carpool application, Directus/PostgreSQL data store |
| **Goal** | Download a machine-readable list for one event. |
| **Trigger** | The admin selects the event CSV export. |
| **Preconditions** | The admin is authenticated; the event exists; export access is permitted. |
| **Postconditions** | A CSV export is returned containing only permitted event-scoped data. |

#### Main success scenario

1. The admin requests `/events/[eventId]/export`.
2. Carpool verifies the admin role and event scope.
3. Carpool loads the event’s trips, vehicles, drivers, and riders.
4. Carpool applies stable column names and the approved privacy policy.
5. Carpool adds a generated timestamp.
6. Carpool returns the CSV download.

#### Alternate and exception flows

- **A1: The actor is a rider or driver.** Carpool returns `403`.
- **A2: The event is not found.** Carpool returns `404`.
- **A3: A backend failure occurs.** Carpool returns an explicit error and does
  not return a partial or cross-event export.
- **A4: Contact fields are restricted.** The export omits or masks them.

#### Business rules and traceability

Applies BR-013, BR-016, and BR-017. See
[design.md §3.8](./design.md#38-export-and-print).

## 10. Cross-cutting exception and security scenarios

### UC-401: Reject an unauthorized operation

1. An actor invokes a route or action outside their role or ownership scope.
2. Carpool resolves the authenticated identity.
3. Carpool evaluates the required role and, for drivers, vehicle ownership.
4. Carpool returns `403`.
5. Carpool does not reveal restricted resource data or whether an unrelated
   resource exists.

This applies when riders attempt administrative operations, when drivers
attempt global operations or another driver’s vehicle, and when any
unauthenticated actor attempts protected operations.

### UC-402: Handle a concurrent capacity conflict

1. Two actors submit reservations for the final available seat.
2. Carpool validates both requests against the current state.
3. One request commits successfully.
4. The other request is serialized behind the first or rejected with `409`.
5. The rejected actor receives refreshed capacity and must choose again.
6. No vehicle has a negative or over-capacity rider count.

### UC-403: Recover from a stale or conflicting update

1. An actor submits a mutation based on an outdated event, vehicle, or trip
   snapshot.
2. Carpool detects that the target state has changed or is no longer valid.
3. Carpool rejects the stale mutation with a conflict or validation response.
4. The UI reloads authoritative server state.
5. The actor can retry using current options.

### UC-404: Handle a backend failure

1. A repository, Directus, identity, or dependent service fails.
2. Carpool records a redacted diagnostic with correlation information.
3. Carpool returns an explicit `500` or `502` outcome as appropriate.
4. The UI displays a recoverable error and retry action.
5. Carpool does not return an empty list, partial success, fabricated capacity,
   or success-shaped fallback.

### UC-405: Protect sensitive data

1. Any use case prepares a response, log record, browser URL, print view, or
   export.
2. Carpool applies field allowlists and the approved privacy policy.
3. Carpool excludes Directus tokens, session tokens, JWTs, passwords, private
   keys, unnecessary profile fields, and unauthorized contact data.
4. Carpool returns or records only the minimum permitted information.

## 11. State and lifecycle rules

### 11.1 Event lifecycle

```text
draft ──publish──> published ──archive──> archived
  │                    │
  └──────archive───────┘
```

- Draft events are editable by admins but are not shown to members.
- Published events are visible to authenticated members and may accept
  transportation decisions.
- Archived events are retained for administrative records but are excluded from
  normal active-event selection.
- Deletion is destructive and should require explicit confirmation.

### 11.2 Trip lifecycle

Trips follow the same draft, published, and archived visibility model.
Published trips may be selected only when their assigned trip rides have
capacity. A trip with active rider assignments must be cleaned up or
transferred before deletion.

### 11.3 Vehicle lifecycle

Vehicles may be created and assigned by admins, edited by admins or their
primary driver within the permitted fields, and retired only after dependent
assignments are cleaned up or transferred. Reducing capacity below the current
rider count is not permitted without an explicit handled outcome.

### 11.4 Transportation decision lifecycle

```text
undecided ──select ride──> ride
    │                       │
    └──opt out──────────> opt_out
                            │
             change decision┴
```

The application must distinguish `undecided`, `ride`, and `opt_out`. A missing
record is not an implicit opt-out.

## 12. Data and privacy boundaries

Use cases may expose only the minimum data required for the actor’s goal:

- Riders see their own transportation status and the event options needed to
  choose a ride.
- Drivers see their own vehicle, its assigned trip rides, and permitted rider
  information for those rides.
- Admins see event-scoped operational information needed to manage the
  Carpool program, subject to the approved contact-field privacy policy.
- No role receives Directus credentials, reusable launch credentials,
  authentication secrets, passwords, private keys, or unrelated CMS data.
- Print and CSV outputs are event-scoped and must apply the same field
  restrictions as interactive views.

## 13. Traceability to design requirements

| Use-case area | Design source |
|---|---|
| Roles and authorization | [design.md §2](./design.md#2-product-model) |
| Event list and authentication-gated landing page | [design.md §3.1](./design.md#31-event-list) |
| Event details and transportation decisions | [design.md §3.2](./design.md#32-event-details-and-transportation-status) |
| Business rules and atomic updates | [design.md §3.3](./design.md#33-business-rules) |
| Event administration | [design.md §3.4](./design.md#34-event-administration) |
| Trip administration | [design.md §3.5](./design.md#35-trip-administration) |
| Vehicle administration | [design.md §3.6](./design.md#36-vehicle-administration) |
| Rider administration and exports | [design.md §3.7–3.8](./design.md#37-rider-administration) |
| Routes and server-side authorization | [design.md §4](./design.md#4-routes-and-ui-composition) |
| Domain entities and constraints | [design.md §5](./design.md#5-domain-and-data-model) |
| Error outcomes and atomic transportation updates | [design.md §6](./design.md#6-server-architecture) |
| Accessibility and consistency | [design.md §7–8](./design.md#7-ui-behavior-and-accessibility) |
| Testing and acceptance scenarios | [design.md §9](./design.md#9-testing-and-acceptance-criteria) |

## 14. Definition of complete use-case coverage

Use-case coverage is complete when:

- every capability in the role matrix has at least one detailed use case;
- every detailed use case defines its actor, goal, trigger, preconditions,
  postconditions, main success flow, and exception behavior;
- rider decisions are modeled independently for outbound and return directions;
- driver permissions are scoped to the primary driver’s own vehicle;
- admin operations cover event, trip, vehicle, assignment, rider, print, and
  export workflows;
- authorization, capacity conflicts, stale updates, backend failures, and
  sensitive-data boundaries are covered;
- the acceptance scenarios in [design.md §9](./design.md#9-testing-and-acceptance-criteria)
  can be traced to one or more use cases.

