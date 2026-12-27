import { Link } from "react-router-dom";
import Button from "./Button.jsx";

export default function EmptyState({ icon: Icon, title, description, ctaLabel, ctaTo }) {
  return (
    <div className="apple-card flex flex-col items-center justify-center text-center py-20 px-6 rounded-[24px] bg-white">
      {Icon && (
        <div className="h-12 w-12 rounded-full bg-[#F5F5F7] flex items-center justify-center text-[#1D1D1F] mb-4">
          <Icon className="h-5 w-5" />
        </div>
      )}
      <h3 className="text-xl font-semibold tracking-[-0.02em] text-[#1D1D1F]">{title}</h3>
      {description && <p className="mt-2 text-sm text-[#6E6E73] max-w-md">{description}</p>}
      {ctaLabel && ctaTo && (
        <Link to={ctaTo} className="mt-6">
          <Button>{ctaLabel}</Button>
        </Link>
      )}
    </div>
  );
}
