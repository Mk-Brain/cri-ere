import { useRef } from "react";
import EntityForm, {
  type EntityFormField,
  type EntityFormValues,
} from "../EntityForm";
import { createOne, uploadPhoto } from "../../services/visiteurService";

const fields: EntityFormField[] = [
  { name: "nom", label: "Nom", required: true },
  { name: "prenom", label: "Prénom", required: true },
  { name: "email", label: "Email", required: true },
  { name: "telephone", label: "Téléphone", type: "tel", required: true },
  {
    name: "photo",
    label: "Photo",
    type: "file",
    accept: "image/*",
    maxFileSize: 5 * 1024 * 1024,
  },
];

export default function NewVisiteurPage() {
  const createdVisitorId = useRef<number | null>(null);

  const handleSubmit = async (
    values: EntityFormValues,
    files: Record<string, File>,
  ) => {
    let visitorId = createdVisitorId.current;
    if (visitorId === null) {
      const visitor = await createOne({
        nom: values.nom.trim(),
        prenom: values.prenom.trim() || undefined,
        email: values.email.trim(),
        telephone: values.telephone.trim(),
      });
      if (visitor.id_visiteur == null) {
        throw new Error("Le visiteur créé ne contient pas d’identifiant.");
      }
      visitorId = visitor.id_visiteur;
      createdVisitorId.current = visitorId;
    }

    if (files.photo) {
      await uploadPhoto(visitorId, files.photo);
    }
  };

  return (
    <EntityForm
      title="Créer un visiteur"
      parentTitle="Visiteurs"
      backPath="/visiteurs"
      fields={fields}
      initialValues={{ nom: "", prenom: "", email: "", telephone: "", photo: "" }}
      onSubmit={handleSubmit}
    />
  );
}
