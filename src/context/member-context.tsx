"use client";

import * as React from "react";
import { clearMemberData } from "@/lib/member-data";

export interface CurrentMember {
  id: string;
  userId: string;
  email: string;
  fullName: string;
  displayName: string;
  phoneNumber: string;
  city: string;
  bloodType: string;
  bio: string;
  avatarUrl?: string | null;
  emergencyContactName: string;
  emergencyContactPhone: string;
  memberNumber: string;
  status: string;
  motorcycleModel: string;
  motorcyclePlate: string;
  motorcycleYear: number | string;
  joinedDate: string;
  qrVerificationToken: string;
}

interface MemberContextType {
  member: CurrentMember | null;
  loading: boolean;
  refreshMember: () => Promise<void>;
  updateMemberLocal: (data: Partial<CurrentMember>) => void;
}

const MemberContext = React.createContext<MemberContextType>({
  member: null,
  loading: true,
  refreshMember: async () => {},
  updateMemberLocal: () => {},
});

export function MemberProvider({ children }: { children: React.ReactNode }) {
  const [member, setMember] = React.useState<CurrentMember | null>(null);
  const [loading, setLoading] = React.useState<boolean>(true);

  const fetchProfile = React.useCallback(async () => {
    try {
      // The session cookie identifies the member, so the login library is not needed first
      const res = await fetch("/api/member/profile", { cache: "no-store" });

      const json = await res.json();
      if (json.success && json.data) {
        setMember(json.data);
      }
    } catch (err) {
      console.error("Gagal memuat profil anggota:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    // The login library renews the session while the portal stays open. It is large, so it
    // loads after the profile instead of delaying the first screen.
    fetchProfile()
      .then(() => import("@/lib/supabase/client"))
      .then(({ createClient }) => createClient())
      .catch((err) => console.error("Gagal memuat pembaruan sesi:", err));
  }, [fetchProfile]);

  // The next person to sign in on this device must not see this member's data
  React.useEffect(() => clearMemberData, []);

  const updateMemberLocal = (data: Partial<CurrentMember>) => {
    setMember((prev) => (prev ? { ...prev, ...data } : null));
  };

  return (
    <MemberContext.Provider
      value={{
        member,
        loading,
        refreshMember: fetchProfile,
        updateMemberLocal,
      }}
    >
      {children}
    </MemberContext.Provider>
  );
}

export function useMember() {
  return React.useContext(MemberContext);
}
