import { notFound } from "next/navigation";
import StatesInteractiveShowcase from "./states-showcase";

/** Component test page for development only; visitors get the regular 404 page */
export default function StatesPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <StatesInteractiveShowcase />;
}
