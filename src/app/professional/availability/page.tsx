import { currentUser } from "@/lib/session";
import { professionalDashboard } from "@/features/professionals/service";
import { professionalAvailability } from "@/features/interviews/service";
import AvailabilityManager from "../availability-manager";
import styles from "../page.module.css";

export default async function ProfessionalAvailability() {
  const u = await currentUser();
  const [applications, slots] = await Promise.all([
    professionalDashboard(u.id),
    professionalAvailability(u.id),
  ]);
  return (
    <AvailabilityManager
      className={styles.section}
      approvedDomains={applications
        .filter((application) => application.status === "APPROVED")
        .map((application) => ({ id: application.domainId, name: application.domain.name }))}
      slots={slots.map((slot) => ({
        id: slot.id,
        domainName: slot.domain.name,
        startsAt: slot.startsAt.toISOString(),
        timeZone: slot.timeZone,
        status: slot.status,
      }))}
    />
  );
}
