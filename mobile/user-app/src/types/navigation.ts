export type RootStackParamList = {
  Login: undefined;
  Register: undefined;
  MainTabs: undefined;
  EventDetail: { eventId: string };
  Booking: { eventId: string };
  Chat: { eventId: string; eventTitle: string };
  QRCode: { bookingId: string; bookingCode: string };
};

export type MainTabParamList = {
  Home: undefined;
  Search: undefined;
  Bookings: undefined;
  Profile: undefined;
};
