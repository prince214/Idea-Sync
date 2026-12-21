"use client";

import { useEffect, useState } from "react";
import {
  formatCreatedDateLong,
  formatCreatedRelative,
} from "@/lib/format-created";

type CreatedRelativeProps = {
  createdAt: string;
};

export function CreatedRelative({ createdAt }: CreatedRelativeProps) {
  const [label, setLabel] = useState(() => formatCreatedDateLong(createdAt));

  useEffect(() => {
    setLabel(formatCreatedRelative(createdAt));
  }, [createdAt]);

  return <span>Created {label}</span>;
}