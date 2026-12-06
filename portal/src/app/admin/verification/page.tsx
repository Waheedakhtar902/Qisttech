"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { VerificationQueueItem } from "@qisttech/shared";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api, errorMessage, unwrap } from "@/lib/api";

function waitingFor(submittedAt: string): string {
  const hours = Math.floor((Date.now() - new Date(submittedAt).getTime()) / 3_600_000);
  if (hours < 1) return "under an hour";
  if (hours < 48) return `${hours} h`;
  return `${Math.floor(hours / 24)} days`;
}

export default function VerificationQueuePage() {
  const [queue, setQueue] = useState<VerificationQueueItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    unwrap<VerificationQueueItem[]>(api.get("/admin/verification/queue"))
      .then(setQueue)
      .catch((err) => setError(errorMessage(err)));
  }, []);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Verification queue</h1>
        <p className="text-sm text-muted-foreground">Customers who submitted their documents, oldest first. Target: within 24 hours.</p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {!queue && !error && <Skeleton className="h-48" />}

      {queue && queue.length === 0 && <p className="rounded-lg border p-8 text-center text-sm text-muted-foreground">Nobody is waiting. 🎉</p>}

      {queue && queue.length > 0 && (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Type</TableHead>
                <TableHead className="hidden md:table-cell">University</TableHead>
                <TableHead className="hidden sm:table-cell">Phone</TableHead>
                <TableHead className="text-right">Waiting</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {queue.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>
                    <Link href={`/admin/verification/${item.id}`} className="font-medium underline-offset-4 hover:underline">
                      {item.fullName}
                    </Link>
                    <div className="text-xs text-muted-foreground">{item.email}</div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary">{item.role === "customer_student" ? "Student" : "General"}</Badge>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">{item.universityName ?? "—"}</TableCell>
                  <TableCell className="hidden sm:table-cell tabular-nums">{item.phone}</TableCell>
                  <TableCell className="text-right tabular-nums">{waitingFor(item.submittedAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
