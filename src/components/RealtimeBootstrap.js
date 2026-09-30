'use client';

/**
 * Pass-through wrapper. Socket and Agora are initialized from auth flows
 * (`authSlice` setUser / login) and live viewers as needed.
 */
export default function RealtimeBootstrap({ children }) {
  return children;
}
