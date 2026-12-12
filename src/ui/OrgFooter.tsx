// "Organizat și susținut de", with the TSD and PSD logos on white cards, as at the end of the video.
// The logos are shown exactly as supplied (only resized and converted to WebP).

export function OrgFooter() {
  return (
    <footer className="org">
      <p className="org-cap">Organizat și susținut de</p>
      <div className="org-logos">
        <span className="org-card">
          <img src="/logos/tsd-red.webp" alt="TSD Cornu" width={273} height={320} loading="lazy" decoding="async" />
        </span>
        <span className="org-card">
          <img src="/logos/psd-red.webp" alt="PSD" width={242} height={320} loading="lazy" decoding="async" />
        </span>
      </div>
      <p className="org-name">TSD Cornu &amp; PSD</p>
      <p className="org-cause">Jucăm pentru o cauză: fondurile strânse ajută familiile care au nevoie de sprijin de sărbători.</p>
    </footer>
  );
}
