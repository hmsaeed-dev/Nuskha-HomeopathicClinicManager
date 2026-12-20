"use client";

import React from "react";
import { Minus, Sparkles, TrendingDown, TrendingUp } from "lucide-react";

import type { PastVisit, ReactionType } from "@/types";
import { REACTION_CONFIG } from "@/constants/clinical";
import { VisitActionsMenu } from "@/components/ui/clinical/VisitActionsMenu";

interface OpdHistoryVisitCardProps {
	visit: PastVisit;
	onEdit?: (visit: PastVisit) => void;
	isLatest?: boolean;
	isFocused?: boolean;
	patientName?: string;
	className?: string;
}

const REACTION_ICONS: Record<
	ReactionType,
	React.ComponentType<{ className?: string }>
> = {
	Improved: TrendingUp,
	"No Change": Minus,
	Decline: TrendingDown,
	"First Visit": Sparkles,
};

function splitResponse(symptoms: string): [string, string?] {
	const parts = symptoms
		.split(";")
		.map((part) => part.trim())
		.filter(Boolean);

	return [
		parts[0] ?? "",
		parts.length > 1 ? parts.slice(1).join("; ") : undefined,
	];
}

export const OpdHistoryVisitCard: React.FC<OpdHistoryVisitCardProps> = ({
	visit,
	onEdit,
	isLatest = false,
	isFocused = false,
	patientName,
	className = "",
}) => {
	const reaction =
		REACTION_CONFIG[visit.reaction] ?? REACTION_CONFIG["First Visit"];

	const ReactionIcon = REACTION_ICONS[visit.reaction] ?? Sparkles;

	const [response, alsoNoted] = splitResponse(visit.symptoms);

	const prescriptions = visit.prescriptions;
	const remedyCount = prescriptions.length;

	return (
		<article
			data-visit-id={visit.id}
			data-opd-focusable
			tabIndex={isLatest ? 0 : -1}
			role="button"
			aria-label={`${reaction.label} consultation, ${visit.date}`}
			onClick={() => onEdit?.(visit)}
			onKeyDown={(event) => {
				if (
					event.target === event.currentTarget &&
					(event.key === "Enter" || event.key === " ")
				) {
					event.preventDefault();
					onEdit?.(visit);
				}
			}}
			className={`
        group cursor-pointer rounded-xl border bg-white
        p-3.5 transition-colors duration-150
        focus:outline-none focus-visible:ring-2
        focus-visible:ring-brand-primary

        ${
			isFocused
				? "border-brand-primary ring-2 ring-brand-primary/20"
				: isLatest
					? "border-brand-primary/35"
					: "border-border-subtle hover:border-brand-primary/30"
		}

        ${className}
      `}
		>
			{/* Header */}
			<header className="flex items-center justify-between gap-3">
				<div className="flex items-center gap-2">
					<span
						className={`
              items-center px-2 py-1
              text-[14px] font-bold
              ${reaction.badgeClass}
            `}
					>
						<ReactionIcon className="h-3.5 w-3.5" />
					</span>
				</div>

				<div className="flex items-center gap-2">
					<time className="text-[11px] text-content-secondary">
						{visit.date}
					</time>

					<VisitActionsMenu
						visit={visit}
						onEdit={onEdit}
						patientName={patientName}
					/>
				</div>
			</header>

			{/* Clinical response */}
			<section className="mt-3">
				{response && (
					<p className="text-[13px] font-semibold leading-relaxed text-content-primary">
						{response}
					</p>
				)}

				{alsoNoted && (
					<p className="mt-1 text-[12px] leading-relaxed text-content-secondary">
						{alsoNoted}
					</p>
				)}
			</section>

			{/* Prescriptions */}
			{remedyCount > 0 && (
				<section className="mt-3 pt-2.5">
					<div className="flex flex-wrap items-center gap-x-2 gap-y-1">
						{prescriptions.map((prescription, index) => (
							<React.Fragment
								key={
									prescription.id ||
									`${prescription.remedy}-${index}`
								}
							>

								<div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
									<span className="text-[13px] font-semibold text-content-primary">
										{prescription.remedy}
									</span>

									<span className="rounded-md bg-brand-primary-container px-1.5 py-0.5 font-mono text-[10px] font-bold text-brand-primary-dark">
										{prescription.potency}
									</span>

									{prescription.dosage && (
										<span className="text-[11px] leading-relaxed text-content-secondary">
											{prescription.dosage}
										</span>
									)}
								</div>
							</React.Fragment>
						))}
					</div>
				</section>
			)}
		</article>
	);
};
