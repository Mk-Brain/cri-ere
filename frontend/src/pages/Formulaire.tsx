import type { JSX } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import PhoneInputModule from "react-phone-input-2";
import "react-phone-input-2/lib/style.css";
import "../css/formulaire.css";
import { useDebounce } from "../hooks/useDebounce";

import FormBg from "../assets/images/portail.jpg";
import {
  checkVisitorByPhone,
  createVisitReservation,
  getPublicOptions,
  uploadManagedVisitorPhoto,
} from "../services/reservation";
import type {
  FormOptions,
  ReservationFormData,
  ReservationResult,
} from "../types/DomainTypes";

const isPhoneInputComponent = (
  value: unknown,
): value is typeof PhoneInputModule => typeof value === "function";

function resolvePhoneInput(module: unknown) {
  const component =
    typeof module === "object" && module !== null && "default" in module
      ? module.default
      : module;

  if (!isPhoneInputComponent(component)) {
    throw new TypeError("Le composant de saisie du téléphone est invalide.");
  }

  return component;
}

const PhoneInput = resolvePhoneInput(PhoneInputModule);

function getTodayDate(): string {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${today.getFullYear()}-${month}-${day}`;
}

export const Formulaire = () => {
  const [options, setOptions] = useState<FormOptions | null>(null);
  const [optionsError, setOptionsError] = useState<string | null>(null);
  const [retryOptions, setRetryOptions] = useState(0);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [reservation, setReservation] = useState<ReservationResult | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [isPhotoUploading, setIsPhotoUploading] = useState(false);
  const [reservationDate, setReservationDate] = useState("");
  const debouncedReservationDate = useDebounce(reservationDate);
  const [phoneLookup, setPhoneLookup] = useState("");
  const debouncedPhoneLookup = useDebounce(phoneLookup);
  const phoneLookupRef = useRef("");
  const [visitorType, setVisitorType] = useState<"new" | "returning" | "">("");
  const [matchedVisitor, setMatchedVisitor] = useState<{
    nom: string;
    prenom: string | null;
    email: string;
  } | null>(null);
  const [visitorLookupStatus, setVisitorLookupStatus] = useState<
    "idle" | "checking" | "found" | "not-found" | "error"
  >("idle");
  const [visitorLookupError, setVisitorLookupError] = useState<string | null>(
    null,
  );
  const telephoneInputRef = useRef<HTMLInputElement>(null);
  const [emailValue, setEmailValue] = useState("");
  const [nomValue, setNomValue] = useState("");
  const [prenomValue, setPrenomValue] = useState("");
  const [currentStep, setCurrentStep] = useState(1);
  const choiceStepRef = useRef<HTMLFieldSetElement>(null);
  const contactStepRef = useRef<HTMLFieldSetElement>(null);
  const dateStepRef = useRef<HTMLFieldSetElement>(null);

  useEffect(() => {
    telephoneInputRef.current?.setCustomValidity(
      /^\d{8,15}$/.test(phoneLookup)
        ? ""
        : "Saisissez un numéro de téléphone valide.",
    );
  }, [phoneLookup]);
  const editedVisitorFieldsRef = useRef({
    email: false,
    nom: false,
    prenom: false,
  });

  useEffect(() => {
    let isMounted = true;
    setOptionsError(null);
    if (debouncedReservationDate) {
      getPublicOptions(debouncedReservationDate)
        .then((loadedOptions) => {
          if (isMounted) setOptions(loadedOptions);
        })
        .catch((error: unknown) => {
          if (isMounted) {
            setOptionsError(
              error instanceof Error
                ? error.message
                : "Impossible de charger les options de visite.",
            );
          }
        });
    }

    return () => {
      isMounted = false;
    };
  }, [debouncedReservationDate, retryOptions]);

  useEffect(() => {
    const phone = debouncedPhoneLookup.trim();
    if (phone.length < 6) {
      setMatchedVisitor(null);
      setVisitorLookupStatus("idle");
      if (!editedVisitorFieldsRef.current.email) setEmailValue("");
      if (!editedVisitorFieldsRef.current.nom) setNomValue("");
      if (!editedVisitorFieldsRef.current.prenom) setPrenomValue("");
      return;
    }

    let isCurrent = true;
    checkVisitorByPhone(phone)
      .then((visitor) => {
        if (!isCurrent) return;
        if (phoneLookupRef.current.trim() !== phone) return;
        if (!visitor) {
          setMatchedVisitor(null);
          setVisitorLookupStatus("not-found");
          if (!editedVisitorFieldsRef.current.email) setEmailValue("");
          if (!editedVisitorFieldsRef.current.nom) setNomValue("");
          if (!editedVisitorFieldsRef.current.prenom) setPrenomValue("");
          return;
        }
        setMatchedVisitor(visitor);
        setVisitorLookupStatus("found");
        if (!editedVisitorFieldsRef.current.email)
          setEmailValue(visitor.email);
        if (!editedVisitorFieldsRef.current.nom)
          setNomValue(visitor.nom);
        if (!editedVisitorFieldsRef.current.prenom)
          setPrenomValue(visitor.prenom ?? "");
      })
      .catch((error: unknown) => {
        if (isCurrent) {
          setMatchedVisitor(null);
          setVisitorLookupStatus("error");
          setVisitorLookupError(
            error instanceof Error
              ? error.message
              : "Impossible de vérifier ce numéro.",
          );
          console.error("Échec de la vérification du visiteur.", error);
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [debouncedPhoneLookup]);

  const handleSubmit = async (
    event: JSX.TargetedEvent<HTMLFormElement, SubmitEvent>,
  ) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    setSubmitError(null);
    setReservation(null);
    if (!visitorType) {
      setSubmitError("Choisissez si c’est votre première visite.");
      setCurrentStep(1);
      return;
    }
    if (
      visitorType === "returning" &&
      (!matchedVisitor || visitorLookupStatus !== "found")
    ) {
      setSubmitError("Vérifiez votre numéro de téléphone avant de continuer.");
      setCurrentStep(2);
      return;
    }
    const existingVisitor =
      visitorType === "returning" ? matchedVisitor : null;
    if (visitorType === "returning" && !existingVisitor) {
      setSubmitError("Vérifiez votre numéro de téléphone avant de continuer.");
      setCurrentStep(2);
      return;
    }
    setIsSubmitting(true);

    const formData = new FormData(event.currentTarget);
    const reservationData: ReservationFormData = {
      visiteur: {
        nom:
          existingVisitor
            ? existingVisitor.nom
            : String(formData.get("nom") ?? "").trim(),
        prenom:
          existingVisitor
            ? existingVisitor.prenom ?? undefined
            : String(formData.get("prenom") ?? "").trim() || undefined,
        email:
          existingVisitor
            ? existingVisitor.email
            : String(formData.get("email") ?? "").trim(),
        telephone: phoneLookup.trim(),
      },
      visite: {
        date_visite: String(formData.get("date_visite") ?? ""),
        nombre_personnes: Number(formData.get("nombre_personnes")),
        id_parcours: Number(formData.get("id_parcours")),
        id_creneau: Number(formData.get("id_creneau")),
        id_guide: Number(formData.get("id_guide")),
      },
    };

    try {
      const result = await createVisitReservation(reservationData);
      setReservation(result);
      if (photoFile && visitorType === "new") {
        setIsPhotoUploading(true);
        try {
          await uploadManagedVisitorPhoto(result.management_token, photoFile);
          setPhotoFile(null);
          setPhotoError(null);
        } catch (error) {
          setPhotoError(
            error instanceof Error
              ? error.message
              : "La réservation est créée, mais la photo n’a pas pu être envoyée.",
          );
        } finally {
          setIsPhotoUploading(false);
        }
      }
      formElement.reset();
      setCurrentStep(1);
      setVisitorType("");
      setReservationDate("");
      setOptions(null);
      phoneLookupRef.current = "";
      setPhoneLookup("");
      setEmailValue("");
      setNomValue("");
      setPrenomValue("");
      setMatchedVisitor(null);
      setVisitorLookupStatus("idle");
      setVisitorLookupError(null);
      editedVisitorFieldsRef.current = {
        email: false,
        nom: false,
        prenom: false,
      };
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : "La réservation n’a pas pu être enregistrée. Veuillez réessayer.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePhotoChange = (event: JSX.TargetedEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0] ?? null;
    setPhotoError(null);
    if (!file) {
      setPhotoFile(null);
      return;
    }
    if (!file.type.startsWith("image/")) {
      setPhotoError("Choisissez un fichier image.");
      event.currentTarget.value = "";
      setPhotoFile(null);
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setPhotoError("La photo doit peser 5 Mo maximum.");
      event.currentTarget.value = "";
      setPhotoFile(null);
      return;
    }
    setPhotoFile(file);
  };

  const retryPhotoUpload = async () => {
    if (!photoFile || !reservation) return;
    setIsPhotoUploading(true);
    setPhotoError(null);
    try {
      await uploadManagedVisitorPhoto(reservation.management_token, photoFile);
      setPhotoFile(null);
    } catch (error) {
      setPhotoError(
        error instanceof Error
          ? error.message
          : "La photo n’a pas pu être envoyée.",
      );
    } finally {
      setIsPhotoUploading(false);
    }
  };

  const advanceStep = (
    fieldset: HTMLFieldSetElement | null,
    nextStep: number,
  ) => {
    if (fieldset?.reportValidity()) {
      setCurrentStep(nextStep);
    }
  };

  const advanceContactStep = () => {
    if (!contactStepRef.current?.reportValidity()) return;
    if (
      visitorType === "returning" &&
      (!matchedVisitor || visitorLookupStatus !== "found")
    ) {
      setSubmitError(
        visitorLookupStatus === "error"
          ? visitorLookupError
          : visitorLookupStatus === "checking"
            ? "Vérification du numéro en cours…"
            : "Aucun visiteur trouvé avec ce numéro. Vérifiez-le ou choisissez « première visite ».",
      );
      return;
    }
    setSubmitError(null);
    setCurrentStep(3);
  };

  const optionsUnavailable =
    !options ||
    options.parcours.length === 0 ||
    options.creneaux.length === 0 ||
    options.guides.length === 0;
  const submitLabel = isSubmitting
    ? "Enregistrement…"
    : !options && !optionsError
      ? "Chargement des options…"
      : optionsUnavailable
        ? "Options indisponibles"
        : "Envoyer ma demande";

  return (
    <div
      className="form-page"
      style={{
        backgroundImage: `linear-gradient(rgba(12, 35, 27, 0.45), rgba(12, 35, 27, 0.45)), url(${FormBg})`,
      }}
    >
      <div className="form-page-shell">
        <form className="reservation-form" autoComplete="off" onSubmit={handleSubmit}>
          <h2>Formulaire de réservation</h2>
          <p className="form-description">
            Complétez les étapes pour préparer votre demande de réservation.
          </p>

          <ol className="form-progress" aria-label="Étapes du formulaire">
            {[
              "Type de visite",
              "Vos coordonnées",
              "Date de visite",
              "Détails de la visite",
            ].map((label, index) => {
                const step = index + 1;
                return (
                  <li
                    key={label}
                    className={currentStep === step ? "is-current" : ""}
                    aria-current={currentStep === step ? "step" : undefined}
                  >
                    <span className="form-progress-number">{step}</span>
                    <span>{label}</span>
                  </li>
                );
              })}
          </ol>

          {optionsError && (
            <div className="form-feedback form-feedback--error" role="alert">
              <span>{optionsError}</span>
              <button
                type="button"
                className="retry-btn"
                onClick={() => {
                  setOptions(null);
                  setRetryOptions((current) => current + 1);
                }}
              >
                Réessayer
              </button>
            </div>
          )}

          {!options && !optionsError && debouncedReservationDate && (
            <p className="form-feedback" role="status">
              Chargement des parcours, créneaux et guides…
            </p>
          )}

          {reservation && (
            <div className="form-feedback form-feedback--success" role="status">
              <p>
                Votre demande a bien été enregistrée. Votre référence est le{" "}
                <strong>#{reservation.id_visite}</strong>.
                {" "}
                <a
                  href={`/visite?token=${encodeURIComponent(reservation.management_token)}`}
                  className="reservation-management-link"
                >
                  Consulter et gérer ma visite
                </a>
              </p>
              {photoError && (
                <p className="form-feedback form-feedback--error" role="alert">
                  {photoError}{" "}
                  {photoFile && (
                    <button
                      type="button"
                      className="retry-btn"
                      onClick={retryPhotoUpload}
                      disabled={isPhotoUploading}
                    >
                      {isPhotoUploading ? "Envoi…" : "Réessayer"}
                    </button>
                  )}
                </p>
              )}
            </div>
          )}

          {submitError && (
            <p className="form-feedback form-feedback--error" role="alert">
              {submitError}
            </p>
          )}

          <fieldset
            ref={choiceStepRef}
            className="form-step"
            hidden={currentStep !== 1}
            disabled={isSubmitting}
          >
            <legend>Première visite ou visiteur déjà venu ?</legend>
            <label className="field visitor-type-option">
              <input
                type="radio"
                name="visitor_type"
                value="new"
                required
                checked={visitorType === "new"}
                onChange={() => {
                  setVisitorType("new");
                  setSubmitError(null);
                }}
              />
              <span>Je visite le site pour la première fois</span>
            </label>
            <label className="field visitor-type-option">
              <input
                type="radio"
                name="visitor_type"
                value="returning"
                required
                checked={visitorType === "returning"}
                onChange={() => {
                  setVisitorType("returning");
                  setPhotoFile(null);
                  setPhotoError(null);
                  setSubmitError(null);
                }}
              />
              <span>J’ai déjà visité le site</span>
            </label>
            <button
              type="button"
              className="submit-btn"
              onClick={() => advanceStep(choiceStepRef.current, 2)}
              disabled={isSubmitting}
            >
              Continuer
            </button>
          </fieldset>

          <fieldset
            ref={contactStepRef}
            className="form-step"
            hidden={currentStep !== 2}
            disabled={isSubmitting}
          >
            <legend>
              {visitorType === "returning"
                ? "Retrouver votre profil"
                : "Vos coordonnées"}
            </legend>
            <div className="form-row">
              <div className="field">
                <label className="field-label" htmlFor="reservation-telephone">
                  Téléphone
                </label>
                <PhoneInput
                  country="cm"
                  preferredCountries={["cm", "fr"]}
                  enableSearch
                  countryCodeEditable={false}
                  value={phoneLookup}
                  onChange={(value) => {
                    setPhoneLookup(value);
                    phoneLookupRef.current = value;
                    setVisitorLookupStatus(
                      value.trim().length >= 6 ? "checking" : "idle",
                    );
                    setVisitorLookupError(null);
                    setSubmitError(null);
                  }}
                  inputProps={{
                    id: "reservation-telephone",
                    name: "telephone",
                    ref: telephoneInputRef,
                    placeholder: "Votre numéro de téléphone",
                    autoComplete: "tel",
                    required: true,
                    "aria-label": "Téléphone",
                  }}
                  containerClass="reservation-phone-input"
                  inputClass="reservation-phone-input-control"
                />
              </div>
              {visitorType === "new" && <label className="field">
                <span className="field-label">Adresse e-mail</span>
                <input
                  type="email"
                  name="email"
                  placeholder="nom@exemple.com"
                  autoComplete="email"
                  maxLength={254}
                  required
                  value={emailValue}
                  onInput={(event) => {
                    const input = event.currentTarget;
                    editedVisitorFieldsRef.current.email = true;
                    setEmailValue(input.value);
                  }}
                />
              </label>}
            </div>
            {visitorType === "new" && <div className="form-row">
              <label className="field">
                <span className="field-label">Nom</span>
                <input
                  type="text"
                  name="nom"
                  placeholder="Votre nom"
                  autoComplete="family-name"
                  maxLength={255}
                  required
                  value={nomValue}
                  onInput={(event) => {
                    editedVisitorFieldsRef.current.nom = true;
                    setNomValue(event.currentTarget.value);
                  }}
                />
              </label>
              <label className="field">
                <span className="field-label">Prénom (facultatif)</span>
                <input
                  type="text"
                  name="prenom"
                  placeholder="Votre prénom"
                  autoComplete="given-name"
                  maxLength={255}
                  value={prenomValue}
                  onInput={(event) => {
                    editedVisitorFieldsRef.current.prenom = true;
                    setPrenomValue(event.currentTarget.value);
                  }}
                />
              </label>
            </div>}
            {visitorType === "returning" && (
              <p className="form-feedback" role="status">
                {visitorLookupStatus === "checking" &&
                  "Vérification du numéro…"}
                {visitorLookupStatus === "found" && matchedVisitor && (
                  <>
                    Profil retrouvé :{" "}
                    <strong>
                      {matchedVisitor.prenom
                        ? `${matchedVisitor.prenom} `
                        : ""}
                      {matchedVisitor.nom}
                    </strong>
                  </>
                )}
                {visitorLookupStatus === "not-found" &&
                  "Aucun profil trouvé avec ce numéro. Vérifiez le numéro ou choisissez « première visite »."}
                {visitorLookupStatus === "error" &&
                  (visitorLookupError ??
                    "Impossible de vérifier ce numéro. Réessayez.")}
              </p>
            )}
            {visitorType === "new" && <label className="field reservation-photo-field">
              <span className="field-label">Photo de profil (facultatif, 5 Mo maximum)</span>
              <input
                type="file"
                name="photo"
                accept="image/jpeg,image/png,image/gif,image/webp"
                onChange={handlePhotoChange}
                aria-describedby={photoError ? "reservation-photo-error" : undefined}
              />
              {photoFile && (
                <span className="reservation-photo-name">{photoFile.name}</span>
              )}
              {photoError && !reservation && (
                <span id="reservation-photo-error" className="reservation-photo-error" role="alert">
                  {photoError}
                </span>
              )}
            </label>}

            <div className="form-step-actions">
              <button
                type="button"
                className="form-secondary-btn"
                onClick={() => setCurrentStep(1)}
                disabled={isSubmitting}
              >
                Précédent
              </button>
              <button
                type="button"
                className="submit-btn"
                onClick={advanceContactStep}
                disabled={isSubmitting}
              >
                Continuer
              </button>
            </div>
          </fieldset>

          <fieldset
            ref={dateStepRef}
            className="form-step"
            hidden={currentStep !== 3}
            disabled={isSubmitting}
          >
            <legend>Date de visite</legend>
            <label className="field">
              <span className="field-label">Choisissez une date</span>
              <input
                type="date"
                name="date_visite"
                min={getTodayDate()}
                required
                onChange={(event) => {
                  setOptions(null);
                  setOptionsError(null);
                  setReservationDate(event.currentTarget.value);
                }}
              />
            </label>

            <div className="form-step-actions">
              <button
                type="button"
                className="form-secondary-btn"
                onClick={() => setCurrentStep(2)}
                disabled={isSubmitting}
              >
                Précédent
              </button>
              <button
                type="button"
                className="submit-btn"
                onClick={() => advanceStep(dateStepRef.current, 4)}
                disabled={isSubmitting}
              >
                Continuer
              </button>
            </div>
          </fieldset>

          <fieldset
            className="form-step"
            hidden={currentStep !== 4}
            disabled={isSubmitting}
          >
            <legend>Détails de la visite</legend>
            {options && optionsUnavailable && (
              <p className="form-feedback" role="status">
                Certains éléments de visite ne sont pas disponibles pour cette
                date. Veuillez réessayer ultérieurement ou choisir une autre
                date.
              </p>
            )}
            <div className="form-row">
              <label className="field">
                <span className="field-label">Parcours ou type de visite</span>
                <select
                  name="id_parcours"
                  required
                  defaultValue=""
                  disabled={optionsUnavailable}
                >
                  <option value="" disabled>
                    Choisissez un parcours
                  </option>
                  {options?.parcours.map((parcours) => (
                    <option
                      key={parcours.id_parcours}
                      value={parcours.id_parcours}
                    >
                      {parcours.nom}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span className="field-label">Nombre de visiteurs</span>
                <input
                  type="number"
                  name="nombre_personnes"
                  min={1}
                  step={1}
                  defaultValue={1}
                  required
                />
              </label>
            </div>

            <div className="form-row">
              <label className="field">
                <span className="field-label">Créneau horaire</span>
                <select
                  name="id_creneau"
                  required
                  defaultValue=""
                  disabled={optionsUnavailable}
                >
                  <option value="" disabled>
                    Choisissez un créneau
                  </option>
                  {options?.creneaux.map((creneau) => (
                    <option
                      key={creneau.id_creneau}
                      value={creneau.id_creneau}
                    >
                      {creneau.heure_debut} – {creneau.heure_fin}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span className="field-label">Guide</span>
                <select
                  name="id_guide"
                  required
                  defaultValue=""
                  disabled={optionsUnavailable}
                >
                  <option value="" disabled>
                    Choisissez un guide
                  </option>
                  {options?.guides.map((guide) => (
                    <option key={guide.id_guide} value={guide.id_guide}>
                      {guide.prenom ? `${guide.prenom} ` : ""}
                      {guide.nom}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="form-step-actions">
              <button
                type="button"
                className="form-secondary-btn"
                onClick={() => setCurrentStep(3)}
                disabled={isSubmitting}
              >
                Précédent
              </button>
              <button
                type="submit"
                className="submit-btn"
                disabled={isSubmitting || optionsUnavailable}
              >
                {submitLabel}
              </button>
            </div>
          </fieldset>
        </form>

        <a href="/" className="back-home-btn" title="Retour à l’accueil">
          <span>▲</span>
          <span>Accueil</span>
        </a>
      </div>
    </div>
  );
};
