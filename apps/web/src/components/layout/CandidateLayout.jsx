import { Bell, BookOpenCheck, CreditCard, FileCheck2, Home, UserRound } from "lucide-react";
import DashboardLayout from "./DashboardLayout.jsx";

const items = [
    { label: "Overview", to: "/candidate/dashboard", icon: Home },
    { label: "Application", to: "/candidate/application", icon: BookOpenCheck },
    { label: "Payments & waiver", to: "/candidate/payments", icon: CreditCard },
    { label: "Admit card", to: "/candidate/admit-card", icon: FileCheck2 },
    { label: "Results", to: "/candidate/results", icon: UserRound },
    { label: "Notifications", to: "/candidate/notifications", icon: Bell }
];

export default function CandidateLayout({ title, description, children }) {
    return <DashboardLayout items={items} title={title} description={description}>{children}</DashboardLayout>;
}
