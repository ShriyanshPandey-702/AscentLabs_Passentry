import { AlertCircle } from "lucide-react";
import Button from "./Button.jsx";

export default function ErrorState({ message = "Something went wrong.", onRetry }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-16 px-6 rounded-[24px] border border-[#D70015]/20 bg-[#D70015]/5">
      <AlertCircle className="h-8 w-8 text-[#D70015] mb-3" />
      <p className="text-sm font-medium text-[#1D1D1F]">{message}</p>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry} className="mt-4">
          Try again
        </Button>
      )}
    </div>
  );
}
