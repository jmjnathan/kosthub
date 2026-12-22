import { SurveyTable } from "@/components/admin/SurveyTable";
import { getBookedSlots, getSurveyRows } from "@/server/queries/surveys";

export const metadata = { title: "Janji Survey" };

export default async function AdminSurveysPage() {
  const [rows, booked] = await Promise.all([getSurveyRows(), getBookedSlots()]);
  return <SurveyTable rows={rows} booked={booked} />;
}
