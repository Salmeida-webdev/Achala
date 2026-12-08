export type Experience = {
  id: string;
  title: string;
  category: string;
  tagline: string;
  description: string;
  location: string;
  duration_minutes: number;
  max_participants: number;
  rules: string;
  image_url: string;
  accent: string;
  featured: number | boolean;
};

export type Slot = {
  id: string;
  experience_id: string;
  slot_date: string;
  starts_at: string;
  time_label: string;
  capacity: number;
  is_open: number | boolean;
  available: number;
  booked_seats?: number;
  experience_title?: string;
  title?: string;
  category?: string;
  image_url: string;
};

export type Reservation = {
  code: string;
  participants: number;
  status: string;
  reschedule_count: number;
  created_at: string;
  customer_email: string;
  full_name: string;
  title: string;
  category: string;
  location: string;
  image_url: string;
  duration_minutes: number;
  experience_id?: string;
  slot_id: string;
  slot_date: string;
  time_label: string;
  starts_at: string;
  can_cancel?: boolean;
  can_reschedule?: boolean;
  is_upcoming?: boolean;
  is_past?: boolean;
};

export type AdminExperience = Experience & {
  upcoming_open_slots: number;
  upcoming_closed_slots: number;
  upcoming_reservations: number;
  upcoming_reserved_seats: number;
  next_available_date: string | null;
};

export type AdminCustomer = {
  email: string;
  full_name: string;
  total_reservations: number;
  active_reservations: number;
  completed_reservations: number;
  canceled_reservations: number;
  no_shows: number;
  total_participants: number;
  last_reservation_date: string | null;
  next_reservation_date: string | null;
};

export type AdminData = {
  range_days: number;
  selected_date: string;
  metrics: {
    total_reservations: number;
    cancellations: number;
    requests: number;
    confirmed: number;
    completed: number;
    no_shows: number;
    active_reservations: number;
    total_participants: number;
    unique_customers: number;
    cancellation_rate: number;
    confirmation_rate: number;
    attendance_rate: number;
    no_show_rate: number;
    occupancy: number;
    reserved_seats: number;
    total_capacity: number;
    available_seats: number;
    open_slots: number;
  };
  daily: Array<{ date: string; capacity: number; booked_seats: number }>;
  dates: Array<{ slot_date: string; open_slots: number; total_slots: number }>;
  slots: Slot[];
  reservations: Reservation[];
  experiences: AdminExperience[];
  customers: AdminCustomer[];
};
