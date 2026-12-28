import type { LucideIcon } from "lucide-react"
import {
  Award,
  Building2,
  Cake,
  CalendarDays,
  HeartHandshake,
  // FileBarChart,
  Image as ImageIcon,
  IndianRupee,
  // Landmark,
  LayoutDashboard,
  // MapPin,
  Megaphone,
  // Settings,
  Users,
} from "lucide-react"

export interface NavItem {
  title: string
  path: string
  icon: LucideIcon
  superAdminOnly?: boolean
}

export interface NavSection {
  title: string
  items: NavItem[]
}

export const NAV_SECTIONS: NavSection[] = [
  {
    title: "Menu",
    items: [
      { title: "Dashboard", path: "/admin/dashboard", icon: LayoutDashboard },
      { title: "Members", path: "/admin/members", icon: Users },
      { title: "Social Groups", path: "/admin/groups", icon: Building2 },
      { title: "Advertisements", path: "/admin/advertisements", icon: Megaphone },
      { title: "Events & Celebrations", path: "/admin/events", icon: CalendarDays },
      // { title: "Post Holders", path: "/admin/post-holders", icon: Landmark },
      {
        title: "Federation Post Holders",
        path: "/admin/federation-post-holders",
        icon: Award,
        superAdminOnly: true,
      },
      { title: "Group Payments", path: "/admin/payments", icon: IndianRupee },
      { title: "Social Contribution", path: "/admin/contributions", icon: HeartHandshake },
      { title: "Jain Tirth", path: "/admin/jain-tirths", icon: ImageIcon },
      {
        title: "Birthdays & Anniversaries",
        path: "/admin/celebrations",
        icon: Cake,
        superAdminOnly: true,
      },
    ],
  },
]

export const ALL_PATHS = NAV_SECTIONS.flatMap((s) => s.items.map((i) => i.path))
