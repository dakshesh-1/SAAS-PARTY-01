import React from 'react';
import { View, Text } from 'react-native';

const EventDetailScreen: React.FC = () => {
  return (
    <View className="flex-1 justify-center items-center bg-white">
      <Text className="text-xl text-gray-600">Event Details</Text>
      <Text className="text-gray-500 mt-2">Coming soon...</Text>
    </View>
  );
};

export default EventDetailScreen;
