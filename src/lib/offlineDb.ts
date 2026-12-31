import Dexie, { type Table } from 'dexie';
import type {
  Appointment,
  Business,
  Client,
  Service,
  Specialist,
  SyncQueueItem
} from '../types';

class StyleInnOfflineDB extends Dexie {
  businesses!: Table<Business, string>;
  specialists!: Table<Specialist, string>;
  services!: Table<Service, string>;
  clients!: Table<Client, string>;
  appointments!: Table<Appointment, string>;
  sync_queue!: Table<SyncQueueItem, number>;

  constructor() {
    super('styleinn_booking_offline_db');
    this.version(1).stores({
      businesses: 'id, slug, owner_user_id',
      specialists: 'id, business_id, is_active',
      services: 'id, business_id, is_active',
      clients: 'id, business_id, phone, name',
      appointments: 'id, business_id, appointment_date, specialist_id, client_id, status',
      sync_queue: '++id, table, operation, created_at'
    });
  }
}

export const offlineDb = new StyleInnOfflineDB();

export async function enqueueSync(
  table: SyncQueueItem['table'],
  operation: SyncQueueItem['operation'],
  payload: Record<string, unknown>
) {
  await offlineDb.sync_queue.add({
    table,
    operation,
    payload,
    created_at: new Date().toISOString()
  });
}

export async function cacheBusinessData(data: {
  business: Business;
  specialists: Specialist[];
  services: Service[];
  clients: Client[];
  appointments: Appointment[];
}) {
  await offlineDb.transaction(
    'rw',
    [
      offlineDb.businesses,
      offlineDb.specialists,
      offlineDb.services,
      offlineDb.clients,
      offlineDb.appointments
    ],
    async () => {
      await offlineDb.businesses.put(data.business);
      await offlineDb.specialists.bulkPut(data.specialists);
      await offlineDb.services.bulkPut(data.services);
      await offlineDb.clients.bulkPut(data.clients);
      await offlineDb.appointments.bulkPut(data.appointments);
    }
  );
}
