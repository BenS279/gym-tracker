import { Tabs } from "expo-router";

import { StyleSheet } from "react-native";

import { Ionicons } from "@expo/vector-icons";



export default function TabsLayout() {

  return (

    <Tabs

      screenOptions={{

        headerShown: false,

        tabBarActiveTintColor: "#8b5cf6",

        tabBarInactiveTintColor: "#b8c0dd",

        tabBarLabelStyle: styles.label,

        tabBarStyle: {

          display: "none",

          height: 0,

          overflow: "hidden",

        },

      }}

    >

      <Tabs.Screen

        name="index"

        options={{

          title: "Home",

          tabBarIcon: ({ color, size }) => (

            <Ionicons name="home" size={size} color={color} />

          ),

        }}

      />

      <Tabs.Screen

        name="progress"

        options={{

          title: "Progress",

          tabBarIcon: ({ color, size }) => (

            <Ionicons name="stats-chart" size={size} color={color} />

          ),

        }}

      />

      <Tabs.Screen

        name="profile"

        options={{

          title: "Profile",

          tabBarIcon: ({ color, size }) => (

            <Ionicons name="person" size={size} color={color} />

          ),

        }}

      />

    </Tabs>

  );

}



const styles = StyleSheet.create({

  label: {

    fontSize: 11,

    fontWeight: "600",

  },

});


