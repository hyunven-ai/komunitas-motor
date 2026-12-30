"use client";

import * as React from "react";
import { ChatRoom, ChatRoomCategory } from "../types/chat.types";
import { fetchChatRooms, groupRoomsByCategory, DEFAULT_CHAT_ROOMS } from "../services/room.service";

/** `initialRooms` are the rooms the server already read; without them they are fetched here. */
export function useChatRooms(initialSlug = "general", initialRooms?: ChatRoom[]) {
  const [rooms, setRooms] = React.useState<ChatRoom[]>(initialRooms ?? DEFAULT_CHAT_ROOMS);
  const [activeSlug, setActiveSlug] = React.useState<string>(initialSlug);
  const [loading, setLoading] = React.useState<boolean>(!initialRooms);
  const [searchQuery, setSearchQuery] = React.useState<string>("");

  React.useEffect(() => {
    if (initialRooms) return;
    let mounted = true;
    async function load() {
      setLoading(true);
      const data = await fetchChatRooms();
      if (mounted) {
        setRooms(data);
        setLoading(false);
      }
    }
    load();
    return () => {
      mounted = false;
    };
  }, [initialRooms]);

  const activeRoom = React.useMemo(() => {
    return rooms.find((r) => r.slug === activeSlug) || rooms[0] || null;
  }, [rooms, activeSlug]);

  const filteredRooms = React.useMemo(() => {
    if (!searchQuery.trim()) return rooms;
    const q = searchQuery.toLowerCase();
    return rooms.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        (r.description && r.description.toLowerCase().includes(q))
    );
  }, [rooms, searchQuery]);

  const groupedRooms = React.useMemo(() => {
    return groupRoomsByCategory(filteredRooms);
  }, [filteredRooms]);

  return {
    rooms,
    groupedRooms,
    activeRoom,
    // An unknown ?channel= opens the first room
    activeSlug: activeRoom?.slug ?? activeSlug,
    setActiveSlug,
    loading,
    searchQuery,
    setSearchQuery,
  };
}

