import { useQuery } from "@tanstack/react-query";
import { api } from "../api/client";

export const useMedications = () =>
  useQuery({ queryKey: ["medications"], queryFn: () => api.medications() });

export const useConditions = () =>
  useQuery({ queryKey: ["conditions"], queryFn: () => api.conditions() });

export const useAppointments = () =>
  useQuery({ queryKey: ["appointments"], queryFn: () => api.appointments() });

export const useLabs = () =>
  useQuery({ queryKey: ["labs"], queryFn: () => api.labs() });

export const useAllergies = () =>
  useQuery({ queryKey: ["allergies"], queryFn: () => api.allergies() });