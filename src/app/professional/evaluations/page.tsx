import { currentUser } from "@/lib/session";
import { interviewerEvaluationHistory } from "@/features/interviews/evaluations";
import { eligibleCalibrationCases } from "@/features/interviews/review";
import EvaluationWorkbench from "../evaluation-workbench";
import CalibrationWorkbench from "../calibration-workbench";
import { closeOverdue, evaluationsFor } from "../data";
import styles from "../page.module.css";

export default async function ProfessionalEvaluations() {
  const u = await currentUser();
  // Overdue interviews close first so they show up as ready to evaluate.
  await closeOverdue();
  const [sessions, history, calibrationCases] = await Promise.all([
    evaluationsFor(u.id),
    interviewerEvaluationHistory(u.id),
    eligibleCalibrationCases(u.id),
  ]);
  return (
    <>
      <EvaluationWorkbench className={styles.section} sessions={sessions} history={history} />
      {calibrationCases.length ? (
        <CalibrationWorkbench className={styles.section} cases={calibrationCases} />
      ) : (
        <details className={styles.section}>
          <summary>Calibration cases (none available)</summary>
          <CalibrationWorkbench cases={calibrationCases} />
        </details>
      )}
    </>
  );
}
