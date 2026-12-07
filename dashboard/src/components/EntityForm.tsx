import * as React from "react";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import TextField from "@mui/material/TextField";
import { useNavigate } from "react-router";
import FormPage from "./FormPage";
import PhoneField from "./PhoneField";

export type EntityFormValues = Record<string, string>;

export interface EntityFormField {
  name: string;
  label: string;
  type?: "text" | "tel" | "time" | "file";
  required?: boolean;
  multiline?: boolean;
  minRows?: number;
  accept?: string;
  maxFileSize?: number;
}

interface EntityFormProps {
  title: string;
  parentTitle: string;
  backPath: string;
  fields: EntityFormField[];
  initialValues: EntityFormValues;
  submitLabel?: string;
  loadInitialValues?: () => Promise<EntityFormValues>;
  onSubmit: (
    values: EntityFormValues,
    files: Record<string, File>,
  ) => Promise<void>;
}

export default function EntityForm({
  title,
  parentTitle,
  backPath,
  fields,
  initialValues,
  submitLabel = "Enregistrer",
  loadInitialValues,
  onSubmit,
}: EntityFormProps) {
  const navigate = useNavigate();
  const [values, setValues] = React.useState(initialValues);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [files, setFiles] = React.useState<Record<string, File>>({});
  const [filePreviews, setFilePreviews] = React.useState<Record<string, string>>({});
  const [fileErrors, setFileErrors] = React.useState<Record<string, string>>({});
  const [loadedFor, setLoadedFor] = React.useState<typeof loadInitialValues>();
  const isLoading = !!loadInitialValues && loadedFor !== loadInitialValues;
  const hasFileErrors = Object.keys(fileErrors).length > 0;

  React.useEffect(
    () => () => {
      Object.values(filePreviews).forEach((preview) =>
        URL.revokeObjectURL(preview),
      );
    },
    [filePreviews],
  );

  React.useEffect(() => {
    if (!loadInitialValues) return;

    let isCurrent = true;

    void loadInitialValues()
      .then((loadedValues) => {
        if (isCurrent) {
          setValues(loadedValues);
          setLoadError(null);
        }
      })
      .catch((loadError: unknown) => {
        if (isCurrent) {
          setLoadError(
            loadError instanceof Error ? loadError.message : String(loadError),
          );
        }
      })
      .finally(() => {
        if (isCurrent) setLoadedFor(() => loadInitialValues);
      });

    return () => {
      isCurrent = false;
    };
  }, [loadInitialValues]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError(null);
    setIsSubmitting(true);
    try {
      if (hasFileErrors) return;
      await onSubmit(values, files);
      navigate(backPath);
    } catch (submitError) {
      setSubmitError(
        submitError instanceof Error
          ? submitError.message
          : String(submitError),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <FormPage
      title={title}
      parentTitle={parentTitle}
      backPath={backPath}
      submitLabel={submitLabel}
      onSubmit={handleSubmit}
      error={loadError ?? submitError}
      isSubmitting={isSubmitting}
      submitDisabled={isLoading || !!loadError || hasFileErrors}
    >
      {fields.map((field) =>
        field.type === "tel" ? (
          <PhoneField
            key={field.name}
            name={field.name}
            label={field.label}
            value={values[field.name] ?? ""}
            onChange={(value) =>
              setValues((current) => ({ ...current, [field.name]: value }))
            }
            required={field.required}
          />
        ) : field.type === "file" ? (
          <Box key={field.name}>
            <TextField
              name={field.name}
              label={field.label}
              type="file"
              onChange={(event) => {
                const input = event.currentTarget as HTMLInputElement;
                const file = input.files?.[0];
                const previousPreview = filePreviews[field.name];
                if (previousPreview) URL.revokeObjectURL(previousPreview);
                setFilePreviews((current) => {
                  const next = { ...current };
                  delete next[field.name];
                  return next;
                });
                setFileErrors((current) => {
                  const next = { ...current };
                  delete next[field.name];
                  return next;
                });
                if (!file) {
                  setFiles((current) => {
                    const next = { ...current };
                    delete next[field.name];
                    return next;
                  });
                  return;
                }
                if (field.maxFileSize && file.size > field.maxFileSize) {
                  setFileErrors((current) => ({
                    ...current,
                    [field.name]: "Le fichier dépasse la taille maximale de 5 Mo.",
                  }));
                  setFiles((current) => {
                    const next = { ...current };
                    delete next[field.name];
                    return next;
                  });
                  input.value = "";
                  return;
                }
                if (
                  field.accept?.includes("image/") &&
                  !file.type.startsWith("image/")
                ) {
                  setFileErrors((current) => ({
                    ...current,
                    [field.name]: "Sélectionnez un fichier image valide.",
                  }));
                  setFiles((current) => {
                    const next = { ...current };
                    delete next[field.name];
                    return next;
                  });
                  input.value = "";
                  return;
                }
                setFiles((current) => ({ ...current, [field.name]: file }));
                setFilePreviews((current) => ({
                  ...current,
                  [field.name]: URL.createObjectURL(file),
                }));
              }}
              error={Boolean(fileErrors[field.name])}
              helperText={
                fileErrors[field.name] ??
                (files[field.name]?.name || "Photo facultative, 5 Mo maximum.")
              }
              slotProps={{ htmlInput: { accept: field.accept } }}
              fullWidth
            />
            {(filePreviews[field.name] || values[field.name]) && (
              <Avatar
                src={filePreviews[field.name] ?? values[field.name]}
                alt="Aperçu de la photo du visiteur"
                variant="rounded"
                sx={{ mt: 1, width: 96, height: 96 }}
              />
            )}
          </Box>
        ) : (
          <TextField
            key={field.name}
            name={field.name}
            label={field.label}
            type={field.type ?? "text"}
            value={values[field.name] ?? ""}
            onChange={(event) =>
              setValues((current) => ({
                ...current,
                [field.name]: event.target.value,
              }))
            }
            required={field.required}
            multiline={field.multiline}
            minRows={field.minRows}
            slotProps={
              field.type === "time" ? { htmlInput: { step: 60 } } : undefined
            }
            fullWidth
          />
        ),
      )}
    </FormPage>
  );
}
