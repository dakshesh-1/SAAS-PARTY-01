import React from 'react';
import { View, Text } from 'react-native';

const BookingScreen: React.FC = () => {
  return (
    <View className="flex-1 justify-center items-center bg-white">
      <Text className="text-xl text-gray-600">Book Event</Text>
      <Text className="text-gray-500 mt-2">Coming soon...</Text>
    </View>
  );
};

export default BookingScreen;
