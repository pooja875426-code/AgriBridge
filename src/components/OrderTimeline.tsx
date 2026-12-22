import React from "react";
import { CheckCircle2, Circle, Truck, XCircle } from "lucide-react";
import { CollectionStatus } from "../types";

const STAGES: Array<{ key: CollectionStatus; label: string }> = [
  { key: "Accepted", label: "Accepted" },
  { key: "Collection Scheduled", label: "Transport Scheduled" },
  { key: "Collected", label: "Collected at Farm" },
  { key: "Completed", label: "Completed" },
];

export function OrderTimeline({ status }: { status: CollectionStatus }) {
  if (status === "Cancelled") {
    return (
      <div className="flex items-center gap-2 text-xs font-semibold text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded px-3 py-2">
        <XCircle className="w-4 h-4" />
        <span>Order Cancelled</span>
      </div>
    );
  }

  const currentIdx = Math.max(
    0,
    STAGES.findIndex((s) => s.key === status)
  );

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
      {STAGES.map((stage, idx) => {
        const done = idx <= currentIdx;
        const isTransport = stage.key === "Collection Scheduled";
        return (
          <div
            key={stage.key}
            className={`px-3 py-2 rounded border text-xs flex items-center gap-2 ${
              done
                ? "bg-[#F3FBF6] border-[#BCE3CA] text-[#143326] font-semibold"
                : "bg-[#FAF8F2] border-[#E5DEC9] text-[#6B7B70]"
            }`}
          >
            {done ? (
              isTransport ? (
                <Truck className="w-4 h-4 text-[#16A34A] shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />
              )
            ) : (
              <Circle className="w-4 h-4 opacity-50 shrink-0" />
            )}
            <span className="truncate">{stage.label}</span>
          </div>
        );
      })}
    </div>
  );
}
