export function HeroWorkflowIllustration() {
  return (
    <svg
      viewBox="0 0 520 340"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="w-full h-auto drop-shadow-[0_20px_50px_rgba(2,6,23,0.65)]"
      aria-hidden="true"
    >
      {/* Background Frame */}
      <rect x="8" y="8" width="504" height="324" rx="16" fill="#0B1222" stroke="rgba(255,255,255,0.12)" strokeWidth="1.5" />
      <rect x="8" y="8" width="504" height="38" rx="16" fill="#0F172A" />
      <circle cx="30" cy="27" r="4.5" fill="#F43F5E" fillOpacity="0.8" />
      <circle cx="46" cy="27" r="4.5" fill="#F59E0B" fillOpacity="0.8" />
      <circle cx="62" cy="27" r="4.5" fill="#10B981" fillOpacity="0.8" />
      <text x="84" y="31" fill="#94A3B8" fontSize="11" fontFamily="Inter, sans-serif" fontWeight="600">
        BriefReady Workspace
      </text>

      {/* Left: Informal Client Message */}
      <rect x="24" y="64" width="184" height="248" rx="10" fill="#070C18" stroke="rgba(255,255,255,0.08)" />
      <text x="38" y="86" fill="#64748B" fontSize="10" fontFamily="Inter, sans-serif" fontWeight="700" letterSpacing="0.06em">
        CLIENT MESSAGE
      </text>
      <rect x="38" y="100" width="156" height="58" rx="8" fill="#1E293B" fillOpacity="0.55" />
      <text x="48" y="118" fill="#E2E8F0" fontSize="10" fontFamily="Inter, sans-serif">
        &ldquo;Need a modern website
      </text>
      <text x="48" y="133" fill="#E2E8F0" fontSize="10" fontFamily="Inter, sans-serif">
        with an online menu &amp;
      </text>
      <text x="48" y="148" fill="#E2E8F0" fontSize="10" fontFamily="Inter, sans-serif">
        booking form ASAP.&rdquo;
      </text>

      {/* Highlighted spans */}
      <rect x="38" y="172" width="156" height="24" rx="6" fill="#10B981" fillOpacity="0.15" stroke="#10B981" strokeOpacity="0.4" />
      <text x="48" y="188" fill="#6EE7B7" fontSize="9.5" fontFamily="Inter, sans-serif">
        ✓ &ldquo;online menu &amp; booking&rdquo;
      </text>

      <rect x="38" y="206" width="156" height="24" rx="6" fill="#F59E0B" fillOpacity="0.15" stroke="#F59E0B" strokeOpacity="0.4" />
      <text x="48" y="222" fill="#FCD34D" fontSize="9.5" fontFamily="Inter, sans-serif">
        ? &ldquo;modern&rdquo; / &ldquo;ASAP&rdquo;
      </text>

      <rect x="38" y="240" width="156" height="24" rx="6" fill="#F43F5E" fillOpacity="0.15" stroke="#F43F5E" strokeOpacity="0.4" />
      <text x="48" y="256" fill="#FDA4AF" fontSize="9.5" fontFamily="Inter, sans-serif">
        ! Budget &amp; deadline missing
      </text>

      {/* Connector Arrow */}
      <path d="M214 188 L242 188" stroke="#38BDF8" strokeWidth="2" strokeDasharray="3 3" />
      <polygon points="242,184 250,188 242,192" fill="#38BDF8" />

      {/* Right: Structured Brief */}
      <rect x="256" y="64" width="240" height="248" rx="10" fill="#0F172A" stroke="rgba(56,189,248,0.25)" />
      <text x="272" y="86" fill="#38BDF8" fontSize="10" fontFamily="Inter, sans-serif" fontWeight="700" letterSpacing="0.06em">
        STRUCTURED BRIEF
      </text>

      {/* Brief Cards */}
      <rect x="272" y="100" width="208" height="44" rx="8" fill="#1E293B" fillOpacity="0.7" stroke="rgba(255,255,255,0.08)" />
      <text x="284" y="117" fill="#94A3B8" fontSize="9" fontFamily="Inter, sans-serif" fontWeight="600">CONFIRMED DELIVERABLES</text>
      <text x="284" y="133" fill="#F8FAFC" fontSize="10" fontFamily="Inter, sans-serif">Online Menu, Table Booking Form</text>

      <rect x="272" y="154" width="208" height="44" rx="8" fill="#1E293B" fillOpacity="0.7" stroke="rgba(255,255,255,0.08)" />
      <text x="284" y="171" fill="#94A3B8" fontSize="9" fontFamily="Inter, sans-serif" fontWeight="600">TIMELINE &amp; BUDGET</text>
      <text x="284" y="187" fill="#FCD34D" fontSize="10" fontFamily="Inter, sans-serif" fontStyle="italic">To be confirmed</text>

      <rect x="272" y="208" width="208" height="44" rx="8" fill="#1E293B" fillOpacity="0.7" stroke="rgba(255,255,255,0.08)" />
      <text x="284" y="225" fill="#94A3B8" fontSize="9" fontFamily="Inter, sans-serif" fontWeight="600">ESTIMATE &amp; PROPOSAL</text>
      <text x="284" y="241" fill="#38BDF8" fontSize="10" fontFamily="Inter, sans-serif">Ready to export &amp; send</text>

      {/* Bottom status bar */}
      <rect x="272" y="264" width="98" height="28" rx="6" fill="#2563EB" />
      <text x="321" y="282" textAnchor="middle" fill="#FFFFFF" fontSize="10" fontFamily="Inter, sans-serif" fontWeight="600">
        Copy Brief
      </text>
      <rect x="380" y="264" width="100" height="28" rx="6" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.12)" />
      <text x="430" y="282" textAnchor="middle" fill="#E2E8F0" fontSize="10" fontFamily="Inter, sans-serif" fontWeight="600">
        Export PDF
      </text>
    </svg>
  );
}

export function EmptyProjectsIllustration() {
  return (
    <svg viewBox="0 0 120 90" fill="none" xmlns="http://www.w3.org/2000/svg" className="mx-auto h-20 w-auto" aria-hidden="true">
      <rect x="18" y="18" width="84" height="58" rx="10" fill="#0F172A" stroke="rgba(255,255,255,0.15)" strokeWidth="1.5" />
      <path d="M18 32 H102" stroke="rgba(255,255,255,0.1)" strokeWidth="1.5" />
      <rect x="30" y="42" width="40" height="6" rx="3" fill="#334155" />
      <rect x="30" y="54" width="60" height="6" rx="3" fill="#1E293B" />
      <circle cx="88" cy="25" r="3" fill="#38BDF8" />
    </svg>
  );
}
