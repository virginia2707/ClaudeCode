import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { Router } from './src/ui/Router';

export default function App() {
  return (
    <>
      <StatusBar style="light" />
      <Router />
    </>
  );
}
