import type { Metadata } from "next";
import { EquipmentDetails } from "@/components/EquipmentDetails";

export const metadata: Metadata = { title: "Equipment details" };

export default function EquipmentDetailsPage() { return <EquipmentDetails />; }
