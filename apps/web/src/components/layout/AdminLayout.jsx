import { Activity, Bell, Building2, ClipboardList, FileSearch, GraduationCap, ListChecks, Trophy } from "lucide-react";
import DashboardLayout from "./DashboardLayout.jsx";

const items = [
    { label: "Dashboard", to: "/admin", icon: Activity },
    { label: "Centres & shifts", to: "/admin/centres", icon: Building2 },
    { label: "Examinations", to: "/admin/examinations", icon: GraduationCap },
    { label: "Allocation", to: "/admin/allocation", icon: ListChecks },
    { label: "Evaluation", to: "/admin/evaluation", icon: FileSearch },
    { label: "Results", to: "/admin/results", icon: Trophy },
    { label: "Notifications", to: "/admin/notifications", icon: Bell },
    { label: "Applications", to: "/admin/applications", icon: ClipboardList }
];

export default function AdminLayout({ title, description, children }) {
    return <DashboardLayout portal="Administration" items={items} title={title} description={description}>{children}</DashboardLayout>;
}
