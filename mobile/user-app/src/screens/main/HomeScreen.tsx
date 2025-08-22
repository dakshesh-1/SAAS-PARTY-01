import React, { useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Image,
} from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from '../../types/navigation';
import { fetchFeaturedEvents } from '../../store/slices/eventSlice';
import { RootState } from '../../store';
import LoadingScreen from '../../components/LoadingScreen';

type HomeScreenNavigationProp = StackNavigationProp<RootStackParamList, 'MainTabs'>;

const HomeScreen: React.FC = () => {
  const dispatch = useDispatch();
  const navigation = useNavigation<HomeScreenNavigationProp>();
  const { featuredEvents, isLoading } = useSelector((state: RootState) => state.events);
  const { user } = useSelector((state: RootState) => state.auth);

  useEffect(() => {
    dispatch(fetchFeaturedEvents() as any);
  }, [dispatch]);

  const handleRefresh = () => {
    dispatch(fetchFeaturedEvents() as any);
  };

  const handleEventPress = (eventId: string) => {
    navigation.navigate('EventDetail', { eventId });
  };

  if (isLoading && featuredEvents.length === 0) {
    return <LoadingScreen message="Loading events..." />;
  }

  return (
    <ScrollView
      className="flex-1 bg-gray-50"
      refreshControl={
        <RefreshControl refreshing={isLoading} onRefresh={handleRefresh} />
      }
    >
      {/* Header */}
      <View className="bg-white px-6 py-4 border-b border-gray-200">
        <Text className="text-2xl font-bold text-gray-900">
          Welcome back, {user?.name?.split(' ')[0]}! 👋
        </Text>
        <Text className="text-gray-600 mt-1">
          Discover amazing events happening around you
        </Text>
      </View>

      {/* Featured Events */}
      <View className="px-6 py-6">
        <View className="flex-row justify-between items-center mb-4">
          <Text className="text-xl font-bold text-gray-900">Featured Events</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Search')}>
            <Text className="text-blue-600 font-medium">See All</Text>
          </TouchableOpacity>
        </View>

        {featuredEvents.length === 0 ? (
          <View className="bg-white rounded-lg p-6 items-center">
            <Text className="text-gray-500 text-center">
              No featured events available at the moment.
            </Text>
            <TouchableOpacity
              className="mt-4 bg-blue-600 px-6 py-2 rounded-lg"
              onPress={() => navigation.navigate('Search')}
            >
              <Text className="text-white font-medium">Browse Events</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View className="space-y-4">
            {featuredEvents.map((event) => (
              <TouchableOpacity
                key={event._id}
                className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden"
                onPress={() => handleEventPress(event._id)}
              >
                {event.images && event.images.length > 0 && (
                  <Image
                    source={{ uri: event.images[0] }}
                    className="w-full h-48"
                    resizeMode="cover"
                  />
                )}
                <View className="p-4">
                  <View className="flex-row justify-between items-start mb-2">
                    <Text className="text-lg font-semibold text-gray-900 flex-1 mr-2">
                      {event.title}
                    </Text>
                    {event.isFeatured && (
                      <View className="bg-yellow-100 px-2 py-1 rounded">
                        <Text className="text-yellow-800 text-xs font-medium">
                          Featured
                        </Text>
                      </View>
                    )}
                  </View>
                  
                  <Text className="text-gray-600 mb-3" numberOfLines={2}>
                    {event.description}
                  </Text>
                  
                  <View className="flex-row justify-between items-center">
                    <View className="flex-row items-center">
                      <Text className="text-gray-500 text-sm">
                        📍 {event.venue.city}
                      </Text>
                    </View>
                    <View className="flex-row items-center">
                      <Text className="text-gray-500 text-sm">
                        📅 {new Date(event.startAt).toLocaleDateString()}
                      </Text>
                    </View>
                  </View>
                  
                  <View className="flex-row justify-between items-center mt-3">
                    <Text className="text-blue-600 font-medium">
                      From ₹{Math.min(...event.pricing.map(p => p.price))}
                    </Text>
                    <View className="bg-green-100 px-2 py-1 rounded">
                      <Text className="text-green-800 text-xs font-medium">
                        {event.category}
                      </Text>
                    </View>
                  </View>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>

      {/* Quick Actions */}
      <View className="px-6 py-6">
        <Text className="text-xl font-bold text-gray-900 mb-4">Quick Actions</Text>
        <View className="flex-row space-x-4">
          <TouchableOpacity
            className="flex-1 bg-blue-600 p-4 rounded-lg items-center"
            onPress={() => navigation.navigate('Search')}
          >
            <Text className="text-white font-medium">Browse Events</Text>
          </TouchableOpacity>
          <TouchableOpacity
            className="flex-1 bg-green-600 p-4 rounded-lg items-center"
            onPress={() => navigation.navigate('Bookings')}
          >
            <Text className="text-white font-medium">My Bookings</Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );
};

export default HomeScreen;
