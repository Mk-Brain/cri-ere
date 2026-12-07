import * as React from "react";
import Autocomplete from "@mui/material/Autocomplete";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Divider from "@mui/material/Divider";
import FormControl from "@mui/material/FormControl";
import FormGroup from "@mui/material/FormGroup";
import FormHelperText from "@mui/material/FormHelperText";
import Grid from "@mui/material/Grid";
import InputLabel from "@mui/material/InputLabel";
import MenuItem from "@mui/material/MenuItem";
import FormControlLabel from "@mui/material/FormControlLabel";
import Radio from "@mui/material/Radio";
import RadioGroup from "@mui/material/RadioGroup";
import Select, { type SelectChangeEvent } from "@mui/material/Select";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import dayjs, { type Dayjs } from "dayjs";
import { useLocation, useNavigate } from "react-router";
import FormPage from "../FormPage";
import PhoneField from "../PhoneField";
import {
  createOne as createVisit,
  getAvailabilityOptions,
} from "../../services/visitService";
import {
  checkByPhone,
  getAll as getVisitors,
  uploadPhoto,
} from "../../services/visiteurService";
import type { Visite, Visiteur } from "../../types/DomainTypes";
import type {
  FormFieldValue,
  OptionItem,
  VisitFormState,
  VisitFormValues,
} from "../../types/VisitFormTypes";

const INITIAL_FORM_STATE: VisitFormState = {
  values: {
    date_visite: null,
    nombre_personnes: 1,
    id_parcours: "",
    id_creneau: "",
    id_guide: "",
    nom: "",
    prenom: "",
    email: "",
    telephone: "",
  },
  errors: {},
};

function getInitialFormState(visitor?: Visiteur): VisitFormState {
  return {
    values: {
      ...INITIAL_FORM_STATE.values,
      nom: visitor?.nom ?? "",
      prenom: visitor?.prenom ?? "",
      email: visitor?.email ?? "",
      telephone: visitor?.telephone ?? "",
    },
    errors: {},
  };
}

export default function NewVisitePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const navigationState = location.state as { visitor?: Visiteur } | null;
  const selectedVisitor =
    navigationState?.visitor?.id_visiteur != null
      ? navigationState.visitor
      : undefined;
  const [visitorType, setVisitorType] = React.useState<"new" | "existing" | "">(
    selectedVisitor ? "existing" : "",
  );
  const [visitorChoiceConfirmed, setVisitorChoiceConfirmed] =
    React.useState(false);
  const [existingVisitor, setExistingVisitor] = React.useState<
    Visiteur | undefined
  >(selectedVisitor);
  const [visitorOptions, setVisitorOptions] = React.useState<Visiteur[]>([]);
  const [visitorOptionsLoading, setVisitorOptionsLoading] =
    React.useState(false);
  const [visitorOptionsLoaded, setVisitorOptionsLoaded] =
    React.useState(false);
  const [visitorOptionsError, setVisitorOptionsError] = React.useState<
    string | null
  >(null);
  const [formState, setFormState] = React.useState(() =>
    getInitialFormState(selectedVisitor),
  );
  const [availability, setAvailability] = React.useState<{
    date: string;
    parcours: OptionItem[];
    creneaux: OptionItem[];
    guides: OptionItem[];
    error: string | null;
  }>({ date: "", parcours: [], creneaux: [], guides: [], error: null });
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [photoFile, setPhotoFile] = React.useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = React.useState<string | null>(null);
  const [photoError, setPhotoError] = React.useState<string | null>(null);
  const [createdVisit, setCreatedVisit] = React.useState<Visite | null>(null);
  const [phoneLookup, setPhoneLookup] = React.useState("");
  const [debouncedPhoneLookup, setDebouncedPhoneLookup] = React.useState("");
  const editedVisitorFieldsRef = React.useRef({
    nom: false,
    prenom: false,
    email: false,
  });

  const loadVisitorOptions = React.useCallback(() => {
    if (selectedVisitor || visitorOptionsLoaded || visitorOptionsLoading) return;
    setVisitorOptionsLoading(true);
    setVisitorOptionsError(null);
    void getVisitors()
      .then((visitors) => {
        setVisitorOptions(visitors);
        setVisitorOptionsLoaded(true);
      })
      .catch((error: unknown) => {
        setVisitorOptionsError(
          error instanceof Error
            ? error.message
            : "Impossible de charger les visiteurs.",
        );
      })
      .finally(() => setVisitorOptionsLoading(false));
  }, [selectedVisitor, visitorOptionsLoaded, visitorOptionsLoading]);

  React.useEffect(
    () => () => {
      if (photoPreview) URL.revokeObjectURL(photoPreview);
    },
    [photoPreview],
  );

  React.useEffect(() => {
    const date = formState.values.date_visite;
    if (!date?.isValid()) {
      return;
    }

    let isCurrent = true;
    const dateKey = date.format("YYYY-MM-DD");
    void getAvailabilityOptions(dateKey)
      .then((options) => {
        if (!isCurrent) return;
        const parcours = options.parcours.map(({ id_parcours, nom }) => ({
          id: id_parcours,
          label: nom,
        }));
        const creneaux = options.creneaux.map(
          ({ id_creneau, heure_debut, heure_fin }) => ({
            id: id_creneau,
            label: `${heure_debut} - ${heure_fin}`,
          }),
        );
        const guides = options.guides.map(({ id_guide, nom, prenom }) => ({
          id: id_guide,
          label: `${prenom ? `${prenom} ` : ""}${nom}`,
        }));

        setAvailability({
          date: dateKey,
          parcours,
          creneaux,
          guides,
          error: null,
        });
        setFormState((current) => {
          const values = current.values;
          return {
            ...current,
            values: {
              ...values,
              id_parcours:
                typeof values.id_parcours === "number" &&
                parcours.some((option) => option.id === values.id_parcours)
                  ? values.id_parcours
                  : "",
              id_creneau:
                typeof values.id_creneau === "number" &&
                creneaux.some((option) => option.id === values.id_creneau)
                  ? values.id_creneau
                  : "",
              id_guide:
                typeof values.id_guide === "number" &&
                guides.some((option) => option.id === values.id_guide)
                  ? values.id_guide
                  : "",
            },
          };
        });
      })
      .catch((error) => {
        if (!isCurrent) return;
        setAvailability({
          date: dateKey,
          parcours: [],
          creneaux: [],
          guides: [],
          error:
            error instanceof Error
              ? error.message
              : "Impossible de charger les options disponibles.",
        });
      });

    return () => {
      isCurrent = false;
    };
  }, [formState.values.date_visite]);

  React.useEffect(() => {
    if (selectedVisitor || visitorType === "existing") return;
    const timeout = window.setTimeout(() => {
      setDebouncedPhoneLookup(phoneLookup.trim());
    }, 500);
    return () => window.clearTimeout(timeout);
  }, [phoneLookup, selectedVisitor, visitorType]);

  React.useEffect(() => {
    if (selectedVisitor || visitorType === "existing") return;
    const phone = debouncedPhoneLookup;
    if (phone.length < 6) {
      setFormState((current) => ({
        ...current,
        values: {
          ...current.values,
          ...(!editedVisitorFieldsRef.current.email ? { email: "" } : {}),
          ...(!editedVisitorFieldsRef.current.nom ? { nom: "" } : {}),
          ...(!editedVisitorFieldsRef.current.prenom ? { prenom: "" } : {}),
        },
      }));
      return;
    }

    let isCurrent = true;
    void checkByPhone(phone)
      .then((visitor) => {
        if (!isCurrent) return;
        setFormState((current) => {
          if (!visitor) {
            return {
              ...current,
              values: {
                ...current.values,
                ...(!editedVisitorFieldsRef.current.email ? { email: "" } : {}),
                ...(!editedVisitorFieldsRef.current.nom ? { nom: "" } : {}),
                ...(!editedVisitorFieldsRef.current.prenom
                  ? { prenom: "" }
                  : {}),
              },
            };
          }
          return {
            ...current,
            values: {
              ...current.values,
              ...(!editedVisitorFieldsRef.current.email
                ? { email: visitor.email }
                : {}),
              ...(!editedVisitorFieldsRef.current.nom
                ? { nom: visitor.nom }
                : {}),
              ...(!editedVisitorFieldsRef.current.prenom
                ? { prenom: visitor.prenom ?? "" }
                : {}),
            },
          };
        });
      })
      .catch((error) => {
        if (isCurrent) {
          console.error("Échec de la vérification du visiteur.", error);
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [debouncedPhoneLookup, selectedVisitor, visitorType]);

  const availabilityDate = formState.values.date_visite?.isValid()
    ? formState.values.date_visite.format("YYYY-MM-DD")
    : null;
  const isLoadingOptions =
    availabilityDate !== null && availability.date !== availabilityDate;
  const optionsError =
    availabilityDate !== null && availability.date === availabilityDate
      ? availability.error
      : null;
  const parcoursOptions =
    availabilityDate !== null && availability.date === availabilityDate
      ? availability.parcours
      : [];
  const creneauxOptions =
    availabilityDate !== null && availability.date === availabilityDate
      ? availability.creneaux
      : [];
  const guidesOptions =
    availabilityDate !== null && availability.date === availabilityDate
      ? availability.guides
      : [];

  const handleFieldChange = React.useCallback(
    (name: keyof VisitFormValues, value: FormFieldValue) => {
      setFormState((current) => ({
        ...current,
        values: {
          ...current.values,
          [name]: value as VisitFormValues[typeof name],
        },
      }));
    },
    [],
  );

  const handleReset = React.useCallback(() => {
    setFormState(getInitialFormState(selectedVisitor));
    setSubmitError(null);
    setPhoneLookup(selectedVisitor?.telephone ?? "");
    setDebouncedPhoneLookup("");
    setPhotoFile(null);
    setPhotoError(null);
    setPhotoPreview(null);
    setCreatedVisit(null);
    setVisitorChoiceConfirmed(false);
    editedVisitorFieldsRef.current = { nom: false, prenom: false, email: false };
  }, [selectedVisitor]);

  const handleVisitorTypeChange = (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    if (createdVisit) return;
    const type = event.target.value as "new" | "existing";
    setVisitorType(type);
    setExistingVisitor(type === "existing" ? selectedVisitor : undefined);
    setVisitorChoiceConfirmed(false);
    setVisitorOptionsError(null);
    setSubmitError(null);
    if (type === "existing") loadVisitorOptions();
    if (type === "new") {
      setFormState(getInitialFormState());
      setPhoneLookup("");
      setDebouncedPhoneLookup("");
      editedVisitorFieldsRef.current = {
        nom: false,
        prenom: false,
        email: false,
      };
    }
  };

  const handlePhotoChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    setPhotoError(null);
    setPhotoFile(null);
    setPhotoPreview(null);
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setPhotoError("Sélectionnez un fichier image.");
      event.target.value = "";
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setPhotoError("La photo doit peser 5 Mo maximum.");
      event.target.value = "";
      return;
    }
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  };

  const handleSubmit = React.useCallback(
    async (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      setSubmitError(null);
      const { values } = formState;
      const {
        date_visite,
        nombre_personnes,
        id_parcours,
        id_creneau,
        id_guide,
        nom,
        prenom,
        email,
        telephone,
      } = values;
      const errors: VisitFormState["errors"] = {};
      const visitor =
        visitorType === "existing" ? existingVisitor : undefined;

      if (!date_visite?.isValid()) errors.date_visite = "Date obligatoire.";
      if (typeof nombre_personnes !== "number" || nombre_personnes < 1) {
        errors.nombre_personnes = "Saisis au moins une personne.";
      }
      if (typeof id_parcours !== "number") {
        errors.id_parcours = "Sélectionne un parcours.";
      }
      if (typeof id_creneau !== "number") {
        errors.id_creneau = "Sélectionne un créneau.";
      }
      if (typeof id_guide !== "number") {
        errors.id_guide = "Sélectionne un guide.";
      }
      if (visitorType === "existing" && visitor?.id_visiteur == null) {
        setSubmitError("Sélectionne un visiteur existant.");
        return;
      }
      if (visitorType === "new") {
        if (!nom?.trim()) errors.nom = "Le nom est obligatoire.";
        if (!email?.trim()) errors.email = "L’adresse email est obligatoire.";
        if (!telephone?.trim()) {
          errors.telephone = "Le téléphone est obligatoire.";
        }
      }

      if (Object.keys(errors).length > 0) {
        setFormState((current) => ({ ...current, errors }));
        return;
      }

      if (
        !date_visite ||
        typeof nombre_personnes !== "number" ||
        typeof id_parcours !== "number" ||
        typeof id_creneau !== "number" ||
        typeof id_guide !== "number" ||
        (visitorType !== "existing" && (!nom || !email || !telephone))
      ) {
        return;
      }

      setIsSubmitting(true);
      let visit = createdVisit;
      try {
        if (!visit) {
          visit = await createVisit({
            visiteur: {
              ...(visitor?.id_visiteur != null
                ? { id_visiteur: visitor.id_visiteur }
                : {}),
              nom: visitor?.nom ?? nom!.trim(),
              prenom: visitor?.prenom ?? (prenom?.trim() || undefined),
              email: visitor?.email ?? email!.trim(),
              telephone: visitor?.telephone ?? telephone!.trim(),
            },
            visite: {
              date_visite: date_visite.format("YYYY-MM-DD"),
              nombre_personnes,
              id_parcours,
              id_creneau,
              id_guide,
            },
          });
          setCreatedVisit(visit);
        }
        if (photoFile && (visitorType === "new" || createdVisit)) {
          await uploadPhoto(visit.id_visiteur, photoFile);
        }
        navigate("/visites");
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : "Impossible de créer la visite.";
        setSubmitError(
          visit
            ? `La visite est créée, mais la photo n’a pas pu être envoyée : ${message}`
            : message,
        );
      } finally {
        setIsSubmitting(false);
      }
    },
    [
      createdVisit,
      existingVisitor,
      formState,
      navigate,
      photoFile,
      visitorType,
    ],
  );

  const handleTextChange = React.useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const name = event.target.name as keyof VisitFormValues;
      if (name === "telephone") {
        setPhoneLookup(event.target.value);
      } else if (
        name === "nom" ||
        name === "prenom" ||
        name === "email"
      ) {
        editedVisitorFieldsRef.current[name] = true;
      }
      handleFieldChange(
        name,
        event.target.value,
      );
    },
    [handleFieldChange],
  );

  const handleNumberChange = React.useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const value = event.target.value;
      handleFieldChange(
        event.target.name as keyof VisitFormValues,
        value === "" ? "" : Number(value),
      );
    },
    [handleFieldChange],
  );

  const handleDateChange = React.useCallback(
    (value: Dayjs | null) => handleFieldChange("date_visite", value),
    [handleFieldChange],
  );

  const handleSelectChange = React.useCallback(
    (event: SelectChangeEvent<number | string>) => {
      handleFieldChange(
        event.target.name as keyof VisitFormValues,
        Number(event.target.value),
      );
    },
    [handleFieldChange],
  );

  const { values, errors } = formState;

  return (
    <FormPage
      title="Créer une visite"
      parentTitle="Visites"
      backPath="/visites"
      submitLabel={
        createdVisit ? "Réessayer l’envoi de la photo" : "Enregistrer"
      }
      onSubmit={handleSubmit}
      onReset={handleReset}
      error={submitError ?? optionsError}
      isSubmitting={isSubmitting}
      submitDisabled={isLoadingOptions || !!optionsError}
      noValidate
    >
      {!visitorChoiceConfirmed ? (
        <Box>
          <Typography variant="h6" sx={{ mb: 1 }}>
            Est-ce la première visite ?
          </Typography>
          <Typography color="text.secondary" sx={{ mb: 2 }}>
            Choisissez un parcours pour afficher les champs adaptés.
          </Typography>
          <RadioGroup
            value={visitorType}
            onChange={handleVisitorTypeChange}
            aria-disabled={!!createdVisit}
          >
            <FormControlLabel
              value="new"
              control={<Radio disabled={!!createdVisit} />}
              label="Oui, c’est ma première visite"
            />
            <FormControlLabel
              value="existing"
              control={<Radio disabled={!!createdVisit} />}
              label="Non, je suis déjà venu(e)"
            />
          </RadioGroup>
          {visitorType === "existing" && (
            <Box sx={{ mt: 2 }}>
              {selectedVisitor ? (
                <Alert severity="info">
                  Visiteur sélectionné :{" "}
                  <strong>
                    {selectedVisitor.prenom
                      ? `${selectedVisitor.prenom} `
                      : ""}
                    {selectedVisitor.nom}
                  </strong>
                </Alert>
              ) : (
                <>
                  {visitorOptionsError && (
                    <Alert severity="error" sx={{ mb: 2 }}>
                      {visitorOptionsError}
                      <Button
                        size="small"
                        onClick={loadVisitorOptions}
                      >
                        Réessayer
                      </Button>
                    </Alert>
                  )}
                  <Autocomplete
                    options={visitorOptions}
                    loading={visitorOptionsLoading}
                    value={existingVisitor ?? null}
                    getOptionLabel={(visitor) =>
                      `${visitor.prenom ? `${visitor.prenom} ` : ""}${visitor.nom} — ${visitor.telephone}`
                    }
                    isOptionEqualToValue={(option, value) =>
                      option.id_visiteur === value.id_visiteur
                    }
                    onChange={(_, visitor) =>
                      setExistingVisitor(visitor ?? undefined)
                    }
                    renderInput={(params) => (
                      <TextField
                        {...params}
                        label="Rechercher un visiteur"
                        helperText={
                          visitorOptionsLoading
                            ? "Chargement des visiteurs…"
                            : "Sélectionnez la fiche du visiteur."
                        }
                      />
                    )}
                  />
                </>
              )}
            </Box>
          )}
          <Button
            variant="contained"
            sx={{ mt: 3 }}
            disabled={
              !visitorType ||
              (visitorType === "existing" &&
                existingVisitor?.id_visiteur == null) ||
              visitorOptionsLoading ||
              !!visitorOptionsError
            }
            onClick={() => setVisitorChoiceConfirmed(true)}
          >
            Continuer
          </Button>
        </Box>
      ) : isLoadingOptions ? (
        <Box sx={{ display: "flex", justifyContent: "center", p: 5 }}>
          <CircularProgress />
        </Box>
      ) : (
        <FormGroup>
          {createdVisit && photoFile && (
            <Alert severity="warning">
              La visite est déjà créée. Réessayez l’envoi de la photo ; une
              nouvelle visite ne sera pas créée.
            </Alert>
          )}
          {visitorType === "existing" && existingVisitor && (
            <Alert severity="info">
              Cette visite sera créée pour{" "}
              <strong>
                {existingVisitor.prenom
                  ? `${existingVisitor.prenom} `
                  : ""}
                {existingVisitor.nom}
              </strong>
              .
              <Button
                size="small"
                sx={{ ml: 1 }}
                disabled={!!createdVisit}
                onClick={() => setVisitorChoiceConfirmed(false)}
              >
                Changer
              </Button>
            </Alert>
          )}
          {visitorType === "new" && (
            <>
              <Button
                sx={{ alignSelf: "flex-start", mb: 1 }}
                disabled={!!createdVisit}
                onClick={() => setVisitorChoiceConfirmed(false)}
              >
                Modifier le choix
              </Button>
              <Typography variant="h6" sx={{ mb: 1, color: "primary.main" }}>
                Informations du nouveau visiteur
              </Typography>
              <Grid container spacing={2} sx={{ mb: 1 }}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <PhoneField
                value={values.telephone ?? ""}
                onChange={(value) => {
                  setPhoneLookup(value);
                  handleFieldChange("telephone", value);
                }}
                name="telephone"
                label="Téléphone"
                required
                disabled={!!selectedVisitor}
                error={!!errors.telephone}
                helperText={errors.telephone ?? " "}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                type="email"
                value={values.email ?? ""}
                onChange={handleTextChange}
                name="email"
                label="Adresse email"
                required
                disabled={!!selectedVisitor}
                error={!!errors.email}
                helperText={errors.email ?? " "}
                fullWidth
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                value={values.nom ?? ""}
                onChange={handleTextChange}
                name="nom"
                label="Nom"
                required
                disabled={!!selectedVisitor}
                error={!!errors.nom}
                helperText={errors.nom ?? " "}
                fullWidth
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                value={values.prenom ?? ""}
                onChange={handleTextChange}
                name="prenom"
                label="Prénom"
                disabled={!!selectedVisitor}
                error={!!errors.prenom}
                helperText={errors.prenom ?? " "}
                fullWidth
              />
            </Grid>
                <Grid size={{ xs: 12 }}>
                  <Box>
                    <Button component="label" variant="outlined">
                      Ajouter une photo (facultatif, 5 Mo maximum)
                      <input
                        hidden
                        type="file"
                        accept="image/jpeg,image/png,image/gif,image/webp"
                        onChange={handlePhotoChange}
                      />
                    </Button>
                    {photoFile && (
                      <Typography variant="body2" sx={{ mt: 1 }}>
                        {photoFile.name}
                      </Typography>
                    )}
                    {photoPreview && (
                      <Box
                        component="img"
                        src={photoPreview}
                        alt="Aperçu de la photo du visiteur"
                        sx={{
                          display: "block",
                          width: 96,
                          height: 96,
                          mt: 1,
                          borderRadius: 2,
                          objectFit: "cover",
                        }}
                      />
                    )}
                    {photoError && (
                      <Alert severity="error" sx={{ mt: 1 }}>
                        {photoError}
                      </Alert>
                    )}
                  </Box>
                </Grid>
              </Grid>
            </>
          )}

          <Divider sx={{ my: 2 }} />

          <Typography variant="h6" sx={{ mb: 1, color: "primary.main" }}>
            Détails de la visite
          </Typography>
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <LocalizationProvider dateAdapter={AdapterDayjs}>
                <DatePicker
                  label="Date de la visite *"
                  value={values.date_visite ? dayjs(values.date_visite) : null}
                  onChange={handleDateChange}
                  format="DD/MM/YYYY"
                  minDate={dayjs()}
                  slotProps={{
                    textField: {
                      error: !!errors.date_visite,
                      helperText: errors.date_visite ?? " ",
                      fullWidth: true,
                    },
                  }}
                />
              </LocalizationProvider>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                type="number"
                value={values.nombre_personnes ?? ""}
                onChange={handleNumberChange}
                name="nombre_personnes"
                label="Nombre de personnes"
                required
                slotProps={{ htmlInput: { min: 1 } }}
                error={!!errors.nombre_personnes}
                helperText={errors.nombre_personnes ?? " "}
                fullWidth
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <FormControl error={!!errors.id_parcours} fullWidth required>
                <InputLabel id="parcours-select-label">Parcours</InputLabel>
                <Select
                  labelId="parcours-select-label"
                  name="id_parcours"
                  value={values.id_parcours ?? ""}
                  onChange={handleSelectChange}
                  label="Parcours *"
                >
                  {parcoursOptions.map((option) => (
                    <MenuItem key={option.id} value={option.id}>
                      {option.label}
                    </MenuItem>
                  ))}
                </Select>
                <FormHelperText>{errors.id_parcours ?? " "}</FormHelperText>
              </FormControl>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <FormControl error={!!errors.id_creneau} fullWidth required>
                <InputLabel id="creneau-select-label">
                  Créneau horaire
                </InputLabel>
                <Select
                  labelId="creneau-select-label"
                  name="id_creneau"
                  value={values.id_creneau ?? ""}
                  onChange={handleSelectChange}
                  label="Créneau horaire *"
                >
                  {creneauxOptions.map((option) => (
                    <MenuItem key={option.id} value={option.id}>
                      {option.label}
                    </MenuItem>
                  ))}
                </Select>
                <FormHelperText>{errors.id_creneau ?? " "}</FormHelperText>
              </FormControl>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <FormControl error={!!errors.id_guide} fullWidth required>
                <InputLabel id="guide-select-label">Guide désigné</InputLabel>
                <Select
                  labelId="guide-select-label"
                  name="id_guide"
                  value={values.id_guide ?? ""}
                  onChange={handleSelectChange}
                  label="Guide désigné *"
                >
                  {guidesOptions.map((option) => (
                    <MenuItem key={option.id} value={option.id}>
                      {option.label}
                    </MenuItem>
                  ))}
                </Select>
                <FormHelperText>{errors.id_guide ?? " "}</FormHelperText>
              </FormControl>
            </Grid>
          </Grid>
        </FormGroup>
      )}
    </FormPage>
  );
}
