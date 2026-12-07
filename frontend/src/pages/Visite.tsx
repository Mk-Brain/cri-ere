import { useEffect, useState } from "preact/hooks";
import QRCode from "qrcode";

import "../css/visite.css";
import {
  cancelManagedVisit,
  getManagedVisit,
  getPublicOptions,
  uploadManagedVisitorPhoto,
  updateManagedVisit,
} from "../services/reservation";
import type {
  FormOptions,
  ManagedVisit,
  ManagedVisitUpdate,
} from "../types/DomainTypes";

function getTodayDate(): string {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
}

function formatVisitDate(value: string): string {
  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "long",
  }).format(new Date(`${value}T00:00:00`));
}

function statusLabel(status: ManagedVisit["statut"]): string {
  switch (status) {
    case "EN_ATTENTE":
      return "Confirmée";
    case "EFFECTUEE":
      return "Effectuée";
    case "NON_EFFECTUEE":
      return "Non effectuée";
  }
}

function extractToken(value: string): string {
  const input = value.trim();
  try {
    return new URL(input, window.location.origin).searchParams.get("token") ?? input;
  } catch {
    return input;
  }
}

export const Visite = () => {
  const [token, setToken] = useState(
    () => new URLSearchParams(window.location.search).get("token") ?? "",
  );
  const [tokenInput, setTokenInput] = useState("");
  const [visit, setVisit] = useState<ManagedVisit | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isCancelled, setIsCancelled] = useState(false);
  const [draft, setDraft] = useState<ManagedVisitUpdate | null>(null);
  const [options, setOptions] = useState<FormOptions | null>(null);
  const [optionsError, setOptionsError] = useState<string | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [isPhotoUploading, setIsPhotoUploading] = useState(false);
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [qrError, setQrError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let isCurrent = true;
    setIsLoading(true);
    setLoadError(null);
    setVisit(null);
    setIsCancelled(false);

    getManagedVisit(token)
      .then((loadedVisit) => {
        if (isCurrent) setVisit(loadedVisit);
      })
      .catch((error: unknown) => {
        if (isCurrent) {
          setLoadError(
            error instanceof Error
              ? error.message
              : "Impossible de charger cette visite.",
          );
        }
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false);
      });

    return () => {
      isCurrent = false;
    };
  }, [token]);

  useEffect(() => {
    if (!visit) return;
    let isCurrent = true;
    setQrCode(null);
    setQrError(null);
    QRCode.toDataURL(
      `CRI-ERE | Visite #${visit.id_visite} | ${visit.date_visite}`,
      { width: 220, margin: 1, color: { dark: "#163d2d", light: "#ffffff" } },
    )
      .then((dataUrl) => {
        if (isCurrent) setQrCode(dataUrl);
      })
      .catch((error: unknown) => {
        if (isCurrent) {
          setQrError(
            error instanceof Error
              ? error.message
              : "Le QR code n’a pas pu être généré.",
          );
        }
      });
    return () => {
      isCurrent = false;
    };
  }, [visit]);

  useEffect(() => {
    if (!isEditing || !draft) return;
    let isCurrent = true;
    setOptions(null);
    setOptionsError(null);
    getPublicOptions(draft.date_visite)
      .then((loadedOptions) => {
        if (isCurrent) setOptions(loadedOptions);
      })
      .catch((error: unknown) => {
        if (isCurrent) {
          setOptionsError(
            error instanceof Error
              ? error.message
              : "Impossible de charger les disponibilités.",
          );
        }
      });
    return () => {
      isCurrent = false;
    };
  }, [isEditing, draft?.date_visite]);

  useEffect(
    () => () => {
      if (photoUrl) URL.revokeObjectURL(photoUrl);
    },
    [photoUrl],
  );

  const handleOpen = (event: Event) => {
    event.preventDefault();
    const form = event.currentTarget as HTMLFormElement;
    const formData = new FormData(form);
    const accessToken = extractToken(String(formData.get("access") ?? ""));
    if (accessToken) {
      window.history.replaceState(
        {},
        "",
        `/visite?token=${encodeURIComponent(accessToken)}`,
      );
      setToken(accessToken);
    }
  };

  const startEditing = () => {
    if (!visit) return;
    setFeedback(null);
    setDraft({
      date_visite: visit.date_visite,
      nombre_personnes: visit.nombre_personnes,
      id_parcours: visit.parcours.id_parcours,
      id_creneau: visit.creneau.id_creneau,
      id_guide: visit.guide.id_guide,
    });
    setIsEditing(true);
  };

  const handleSave = async (event: Event) => {
    event.preventDefault();
    if (!draft || !token) return;
    setIsSaving(true);
    setLoadError(null);
    setFeedback(null);
    try {
      const updatedVisit = await updateManagedVisit(token, draft);
      setVisit(updatedVisit);
      setIsEditing(false);
      setDraft(null);
      setFeedback("Les modifications de votre visite ont été enregistrées.");
    } catch (error) {
      setLoadError(
        error instanceof Error
          ? error.message
          : "Impossible d’enregistrer vos modifications.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = async () => {
    if (!token || !window.confirm("Confirmer l’annulation de cette visite ?")) {
      return;
    }
    setIsSaving(true);
    setLoadError(null);
    try {
      await cancelManagedVisit(token);
      setIsCancelled(true);
      setVisit(null);
      setFeedback("Votre visite a été annulée.");
    } catch (error) {
      setLoadError(
        error instanceof Error
          ? error.message
          : "Impossible d’annuler cette visite.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handlePhotoChange = (event: Event) => {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    setPhotoError(null);
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setPhotoError("Choisissez un fichier image.");
      input.value = "";
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setPhotoError("La photo doit peser moins de 5 Mo.");
      input.value = "";
      return;
    }
    setPhotoFile(file);
    setPhotoUrl(URL.createObjectURL(file));
  };

  const handlePhotoUpload = async () => {
    if (!photoFile || !token || !visit) return;
    setIsPhotoUploading(true);
    setPhotoError(null);
    try {
      const persistedPhotoUrl = await uploadManagedVisitorPhoto(token, photoFile);
      setVisit({
        ...visit,
        visiteur: { ...visit.visiteur, photo: persistedPhotoUrl },
      });
      setPhotoFile(null);
      setPhotoUrl(null);
    } catch (error) {
      setPhotoError(
        error instanceof Error ? error.message : "Impossible d’enregistrer la photo.",
      );
    } finally {
      setIsPhotoUploading(false);
    }
  };

  const canManage = visit?.statut === "EN_ATTENTE";
  const hasSelectedSlot = options?.creneaux.some(
    (slot) => slot.id_creneau === draft?.id_creneau,
  );
  const hasSelectedGuide = options?.guides.some(
    (guide) => guide.id_guide === draft?.id_guide,
  );

  return (
    <div className="visit-portal">
      <header className="visit-portal-hero">
        <p className="visit-eyebrow">Votre espace visiteur</p>
        <h1>Préparez votre visite</h1>
        <p>Retrouvez votre réservation et gardez votre billet à portée de main.</p>
      </header>

      <section className="visit-portal-content" aria-live="polite">
        {isLoading && (
          <div className="visit-message" role="status">
            Chargement de votre visite…
          </div>
        )}

        {loadError && (
          <div className="visit-message visit-message--error" role="alert">
            {loadError}
          </div>
        )}

        {feedback && (
          <div className="visit-message visit-message--success" role="status">
            {feedback}
          </div>
        )}

        {!visit && !isLoading && !isCancelled && (!token || loadError) && (
          <section className="visit-access-card">
            <div className="visit-access-icon" aria-hidden="true">✉</div>
            <h2>Accédez à votre réservation</h2>
            <p>
              Utilisez le lien sécurisé envoyé par e-mail après votre demande.
              Vous pouvez coller le lien complet ou son code d’accès ci-dessous.
            </p>
            <form className="visit-access-form" onSubmit={handleOpen}>
              <label htmlFor="visit-access-token">Lien ou code d’accès</label>
              <input
                id="visit-access-token"
                name="access"
                type="text"
                autoComplete="off"
                placeholder="Collez votre lien de gestion"
                required
                value={tokenInput}
                onInput={(event) => setTokenInput(event.currentTarget.value)}
              />
              <button type="submit" className="visit-primary-button">
                Afficher ma visite
              </button>
            </form>
            <a className="visit-text-link" href="/reservation">
              Découvrir nos visites
            </a>
          </section>
        )}

        {isCancelled && (
          <section className="visit-access-card">
            <div className="visit-access-icon" aria-hidden="true">✓</div>
            <h2>Visite annulée</h2>
            <p>Votre réservation a bien été annulée. Vous pouvez réserver une nouvelle visite à tout moment.</p>
            <a className="visit-primary-button visit-button-link" href="/formulaire">
              Réserver une visite
            </a>
          </section>
        )}

        {visit && (
          <>
            <div className="visit-profile-card">
              <div className="visit-profile">
                <div className="visit-photo-frame">
                  {photoUrl ? (
                    <img src={photoUrl} alt="Votre photo de profil" />
                  ) : visit.visiteur.photo ? (
                    <img src={visit.visiteur.photo} alt="Votre photo de profil" />
                  ) : (
                    <span aria-hidden="true">
                      {(visit.visiteur.prenom?.[0] ?? visit.visiteur.nom[0] ?? "V").toUpperCase()}
                    </span>
                  )}
                </div>
                <div className="visit-profile-info">
                  <p className="visit-eyebrow">Bonjour</p>
                  <h2>
                    {visit.visiteur.prenom
                      ? `${visit.visiteur.prenom} ${visit.visiteur.nom}`
                      : visit.visiteur.nom}
                  </h2>
                  <label className="visit-photo-control">
                    Ajouter une photo
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/gif,image/webp"
                      onChange={handlePhotoChange}
                    />
                  </label>
                  {photoFile && (
                    <button
                      type="button"
                      className="visit-secondary-button"
                      onClick={handlePhotoUpload}
                      disabled={isPhotoUploading}
                    >
                      {isPhotoUploading ? "Envoi de la photo…" : "Enregistrer la photo"}
                    </button>
                  )}
                  {photoError && (
                    <p className="visit-inline-error" role="alert">{photoError}</p>
                  )}
                </div>
              </div>
              <div className={`visit-status visit-status--${visit.statut.toLowerCase()}`}>
                <span aria-hidden="true">●</span> {statusLabel(visit.statut)}
              </div>
            </div>

            <div className="visit-detail-layout">
              <section className="visit-details-card">
                <div className="visit-card-heading">
                  <div>
                    <p className="visit-eyebrow">Votre réservation</p>
                    <h2>Visite #{visit.id_visite}</h2>
                  </div>
                  {canManage && !isEditing && (
                    <button
                      type="button"
                      className="visit-secondary-button"
                      onClick={startEditing}
                      disabled={isSaving}
                    >
                      Modifier
                    </button>
                  )}
                </div>

                {isEditing && draft ? (
                  <form className="visit-edit-form" onSubmit={handleSave}>
                    {optionsError && (
                      <p className="visit-inline-error" role="alert">{optionsError}</p>
                    )}
                    <label>
                      Date de visite
                      <input
                        type="date"
                        min={getTodayDate()}
                        required
                        value={draft.date_visite}
                        onInput={(event) =>
                          {
                            setOptions(null);
                            setDraft({
                              ...draft,
                              date_visite: event.currentTarget.value,
                              id_creneau: 0,
                              id_guide: 0,
                            });
                          }
                        }
                      />
                    </label>
                    <label>
                      Nombre de visiteurs
                      <input
                        type="number"
                        min={1}
                        step={1}
                        required
                        value={draft.nombre_personnes}
                        onInput={(event) =>
                          setDraft({
                            ...draft,
                            nombre_personnes: Number(event.currentTarget.value),
                          })
                        }
                      />
                    </label>
                    <label>
                      Parcours
                      <select
                        required
                        value={draft.id_parcours}
                        onChange={(event) =>
                          setDraft({
                            ...draft,
                            id_parcours: Number(event.currentTarget.value),
                          })
                        }
                      >
                        {options?.parcours.map((course) => (
                          <option key={course.id_parcours} value={course.id_parcours}>
                            {course.nom}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Créneau
                      <select
                        required
                        value={draft.id_creneau}
                        disabled={!options}
                        onChange={(event) =>
                          setDraft({
                            ...draft,
                            id_creneau: Number(event.currentTarget.value),
                          })
                        }
                      >
                        <option value={0}>Choisissez un créneau</option>
                        {options?.creneaux.map((slot) => (
                          <option key={slot.id_creneau} value={slot.id_creneau}>
                            {slot.heure_debut} – {slot.heure_fin}
                          </option>
                        ))}
                        {visit.date_visite === draft.date_visite &&
                          !hasSelectedSlot && (
                            <option value={visit.creneau.id_creneau}>
                              {visit.creneau.heure_debut} – {visit.creneau.heure_fin} (actuel)
                            </option>
                          )}
                      </select>
                    </label>
                    <label>
                      Guide
                      <select
                        required
                        value={draft.id_guide}
                        disabled={!options}
                        onChange={(event) =>
                          setDraft({
                            ...draft,
                            id_guide: Number(event.currentTarget.value),
                          })
                        }
                      >
                        <option value={0}>Choisissez un guide</option>
                        {options?.guides.map((guide) => (
                          <option key={guide.id_guide} value={guide.id_guide}>
                            {guide.prenom ? `${guide.prenom} ` : ""}{guide.nom}
                          </option>
                        ))}
                        {visit.date_visite === draft.date_visite &&
                          !hasSelectedGuide && (
                            <option value={visit.guide.id_guide}>
                              {visit.guide.prenom ? `${visit.guide.prenom} ` : ""}
                              {visit.guide.nom} (actuel)
                            </option>
                          )}
                      </select>
                    </label>
                    <div className="visit-edit-actions">
                      <button
                        type="button"
                        className="visit-secondary-button"
                        onClick={() => {
                          setIsEditing(false);
                          setDraft(null);
                        }}
                        disabled={isSaving}
                      >
                        Retour
                      </button>
                      <button
                        type="submit"
                        className="visit-primary-button"
                        disabled={isSaving || !options}
                      >
                        {isSaving ? "Enregistrement…" : "Enregistrer"}
                      </button>
                    </div>
                  </form>
                ) : (
                  <dl className="visit-details-list">
                    <div>
                      <dt>Date</dt>
                      <dd>{formatVisitDate(visit.date_visite)}</dd>
                    </div>
                    <div>
                      <dt>Horaire</dt>
                      <dd>{visit.creneau.heure_debut} – {visit.creneau.heure_fin}</dd>
                    </div>
                    <div>
                      <dt>Parcours</dt>
                      <dd>{visit.parcours.nom}</dd>
                    </div>
                    <div>
                      <dt>Guide</dt>
                      <dd>
                        {visit.guide.prenom ? `${visit.guide.prenom} ` : ""}
                        {visit.guide.nom}
                      </dd>
                    </div>
                    <div>
                      <dt>Participants</dt>
                      <dd>{visit.nombre_personnes} personne{visit.nombre_personnes > 1 ? "s" : ""}</dd>
                    </div>
                  </dl>
                )}

                {canManage && !isEditing && (
                  <button
                    type="button"
                    className="visit-cancel-button"
                    onClick={handleCancel}
                    disabled={isSaving}
                  >
                    {isSaving ? "Annulation…" : "Annuler la visite"}
                  </button>
                )}
              </section>

              <aside className="visit-ticket-card">
                <p className="visit-eyebrow">Votre billet</p>
                <h2>QR code de visite</h2>
                <p>Présentez ce code à l’accueil le jour de votre visite.</p>
                <div className="visit-qr-frame">
                  {qrCode ? (
                    <img src={qrCode} alt={`QR code de la visite numéro ${visit.id_visite}`} />
                  ) : qrError ? (
                    <span className="visit-inline-error">{qrError}</span>
                  ) : (
                    <span className="visit-qr-loading">Génération du billet…</span>
                  )}
                </div>
                <strong>Référence #{visit.id_visite}</strong>
                <small>Le QR code contient uniquement la référence et la date de visite.</small>
              </aside>
            </div>
          </>
        )}
      </section>
    </div>
  );
};
