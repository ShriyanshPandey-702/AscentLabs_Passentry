import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { PlusCircle, Calendar, Pencil, Trash2, CheckCircle, XCircle, Flag } from "lucide-react";
import AdminLayout from "../../components/layout/AdminLayout.jsx";
import { eventService } from "../../services/event.service.js";
import { formatEventDateTime, formatPriceFromPaise } from "../../utils/format.js";
import Badge from "../../components/ui/Badge.jsx";
import Button from "../../components/ui/Button.jsx";
import EmptyState from "../../components/ui/EmptyState.jsx";
import ErrorState from "../../components/ui/ErrorState.jsx";
import { PageSkeleton } from "../../components/ui/Skeleton.jsx";

export default function ManageEventsPage() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [busyId, setBusyId] = useState("");

  const loadEvents = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await eventService.getAdminEvents();
      setEvents(res.data || []);
    } catch (err) {
      setError(err.message || "Unable to load events.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvents();
  }, []);

  const runAction = async (eventId, fn, confirmMsg) => {
    if (confirmMsg && !window.confirm(confirmMsg)) return;
    setActionError("");
    setBusyId(eventId);
    try {
      await fn();
      await loadEvents();
    } catch (err) {
      setActionError(err.message || "Action failed.");
    } finally {
      setBusyId("");
    }
  };

  return (
    <AdminLayout
      title="Manage Events"
      subtitle="Create, publish, update, complete, or cancel your events"
      actions={
        <Link to="/admin/events/new">
          <Button size="sm">
            <PlusCircle className="h-4 w-4" />
            Create event
          </Button>
        </Link>
      }
    >
      {actionError && (
        <div className="mb-4 p-3 rounded-[12px] bg-[#D70015]/10 border border-[#D70015]/20 text-sm text-[#D70015]">
          {actionError}
        </div>
      )}

      {loading ? (
        <PageSkeleton />
      ) : error ? (
        <ErrorState message={error} onRetry={loadEvents} />
      ) : events.length === 0 ? (
        <EmptyState
          icon={Calendar}
          title="No events created yet"
          description="Create your first event to start accepting ticket bookings."
          ctaLabel="Create event"
          ctaTo="/admin/events/new"
        />
      ) : (
        <div className="bg-white border border-black/8 rounded-[20px] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F5F5F7] text-[11px] text-[#6E6E73] uppercase">
                <tr>
                  <th className="px-6 py-3 font-semibold">Event</th>
                  <th className="px-6 py-3 font-semibold">Schedule</th>
                  <th className="px-6 py-3 font-semibold">Price</th>
                  <th className="px-6 py-3 font-semibold">Seats</th>
                  <th className="px-6 py-3 font-semibold">Status</th>
                  <th className="px-6 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/6">
                {events.map((ev) => {
                  const busy = busyId === ev._id;
                  return (
                    <tr key={ev._id} className="hover:bg-[#F5F5F7]/60 transition-colors">
                      <td className="px-6 py-4">
                        <div className="font-semibold text-[#1D1D1F]">{ev.title}</div>
                        <div className="text-xs text-[#6E6E73]">
                          {ev.category} · {ev.location?.city}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-xs text-[#6E6E73]">
                        {formatEventDateTime(ev.startDate)}
                      </td>
                      <td className="px-6 py-4 font-medium">{formatPriceFromPaise(ev.ticketPrice)}</td>
                      <td className="px-6 py-4 text-xs">
                        {ev.bookedCount} / {ev.totalCapacity}
                      </td>
                      <td className="px-6 py-4">
                        <Badge status={ev.status}>{ev.status}</Badge>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center justify-end gap-1.5 flex-wrap">
                          {ev.status === "draft" && (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busy}
                              onClick={() => runAction(ev._id, () => eventService.publishEvent(ev._id))}
                            >
                              <CheckCircle className="h-3.5 w-3.5 text-[#00802B]" />
                              Publish
                            </Button>
                          )}

                          {ev.status === "published" && (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busy}
                              onClick={() => runAction(ev._id, () => eventService.completeEvent(ev._id))}
                            >
                              <Flag className="h-3.5 w-3.5 text-[#0071E3]" />
                              Complete
                            </Button>
                          )}

                          {["draft", "published"].includes(ev.status) && (
                            <>
                              <Link to={`/admin/events/${ev._id}/edit`}>
                                <Button size="sm" variant="ghost" aria-label="Edit event">
                                  <Pencil className="h-3.5 w-3.5" />
                                </Button>
                              </Link>
                              <Button
                                size="sm"
                                variant="ghost"
                                disabled={busy}
                                onClick={() =>
                                  runAction(
                                    ev._id,
                                    () => eventService.cancelEvent(ev._id),
                                    `Cancel "${ev.title}"?`
                                  )
                                }
                                aria-label="Cancel event"
                              >
                                <XCircle className="h-3.5 w-3.5 text-[#B25000]" />
                              </Button>
                            </>
                          )}

                          {ev.bookedCount === 0 && (
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={busy}
                              onClick={() =>
                                runAction(
                                  ev._id,
                                  () => eventService.deleteEvent(ev._id),
                                  `Permanently delete "${ev.title}"?`
                                )
                              }
                              aria-label="Delete event"
                            >
                              <Trash2 className="h-3.5 w-3.5 text-[#D70015]" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
