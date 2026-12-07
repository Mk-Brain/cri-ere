import * as React from "react";
import Alert from "@mui/material/Alert";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import CircularProgress from "@mui/material/CircularProgress";
import Divider from "@mui/material/Divider";
import Grid from "@mui/material/Grid";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import AddIcon from "@mui/icons-material/Add";
import EmailOutlinedIcon from "@mui/icons-material/EmailOutlined";
import ReplyOutlinedIcon from "@mui/icons-material/ReplyOutlined";
import { useLocation, useNavigate, useParams } from "react-router";
import PageContainer from "./PageContainer";
import ResponsiveDialog from "./Dialog";
import {
  deleteOne as deleteMessage,
  getOne as getMessage,
  updateStatus as updateMessageStatus,
} from "../services/MessagesService";
import {
  deleteOne as deleteVisit,
  getOne as getVisit,
  updateStatus as updateVisitStatus,
} from "../services/visitService";
import {
  deleteOne as deleteVisitor,
  getOne as getVisitor,
} from "../services/visiteurService";
import {
  deleteOne as deleteGuide,
  getOne as getGuide,
} from "../services/guideService";
import {
  deleteOne as deleteCourse,
  getOne as getCourse,
} from "../services/parcoursService";
import {
  deleteOne as deleteSlot,
  getOne as getSlot,
} from "../services/creneauService";
import {
  StatutMessage,
  StatutVisite,
  type VisitorMessage,
} from "../types/DomainTypes";

type DetailEntity =
  | "visite"
  | "message"
  | "visiteur"
  | "guide"
  | "parcours"
  | "creneau";
type RecordData = Record<string, unknown>;

const entityConfig: Record<
  DetailEntity,
  {
    title: string;
    listTitle: string;
    listPath: string;
    editPath?: (id: number) => string;
  }
> = {
  visite: {
    title: "Visite",
    listTitle: "Visites",
    listPath: "/visites",
    editPath: (id) => `/visites/edit/${id}`,
  },
  message: { title: "Message", listTitle: "Messages", listPath: "/messages" },
  visiteur: {
    title: "Visiteur",
    listTitle: "Visiteurs",
    listPath: "/visiteurs",
    editPath: (id) => `/visiteurs/edit/${id}`,
  },
  guide: {
    title: "Guide",
    listTitle: "Guides",
    listPath: "/guides",
    editPath: (id) => `/guides/edit/${id}`,
  },
  parcours: {
    title: "Parcours",
    listTitle: "Parcours",
    listPath: "/parcours",
    editPath: (id) => `/parcours/edit/${id}`,
  },
  creneau: {
    title: "Créneau",
    listTitle: "Créneaux",
    listPath: "/crenaux",
    editPath: (id) => `/crenaux/edit/${id}`,
  },
};

const detailLabels: Record<string, string> = {
  id_visite: "Identifiant de la visite",
  id_message: "Identifiant du message",
  id_visiteur: "Identifiant du visiteur",
  id_guide: "Identifiant du guide",
  id_parcours: "Identifiant du parcours",
  id_creneau: "Identifiant du créneau",
  date_visite: "Date de visite",
  date_envoi: "Date d’envoi",
  nombre_personnes: "Nombre de personnes",
  statut: "Statut",
  nom: "Nom",
  prenom: "Prénom",
  email: "E-mail",
  telephone: "Téléphone",
  contenu: "Contenu",
  heure_debut: "Heure de début",
  heure_fin: "Heure de fin",
  description: "Description",
  visiteur: "Visiteur",
  parcours: "Parcours",
  creneau: "Créneau",
  guide: "Guide",
  visites: "Visites associées",
  messages: "Messages associés",
  reponses: "Réponses",
};

function toRecord(value: object): RecordData {
  return Object.fromEntries(Object.entries(value));
}

async function loadRecord(entity: DetailEntity, id: number): Promise<RecordData> {
  switch (entity) {
    case "visite": {
      const visit = await getVisit(id);
      const [visitor, guide, course, slot] = await Promise.all([
        getVisitor(visit.id_visiteur),
        getGuide(visit.id_guide),
        getCourse(visit.id_parcours),
        getSlot(visit.id_creneau),
      ]);
      return {
        ...toRecord(visit),
        visiteur: toRecord(visitor),
        guide: toRecord(guide),
        parcours: toRecord(course),
        creneau: toRecord(slot),
      };
    }
    case "message":
      return toRecord(await getMessage(id));
    case "visiteur":
      return toRecord(await getVisitor(id));
    case "guide":
      return toRecord(await getGuide(id));
    case "parcours":
      return toRecord(await getCourse(id));
    case "creneau":
      return toRecord(await getSlot(id));
  }
}

async function deleteRecord(entity: DetailEntity, id: number): Promise<void> {
  switch (entity) {
    case "visite":
      return deleteVisit(id);
    case "message":
      return deleteMessage(id);
    case "visiteur":
      return deleteVisitor(id);
    case "guide":
      return deleteGuide(id);
    case "parcours":
      return deleteCourse(id);
    case "creneau":
      return deleteSlot(id);
  }
}

function getRecordId(entity: DetailEntity, record: RecordData): number {
  const idKey = {
    visite: "id_visite",
    message: "id_message",
    visiteur: "id_visiteur",
    guide: "id_guide",
    parcours: "id_parcours",
    creneau: "id_creneau",
  }[entity];
  return Number(record[idKey]);
}

function formatDetailValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "object") return JSON.stringify(value, null, 2);
  return String(value);
}

function displayLabel(key: string): string {
  return (
    detailLabels[key] ??
    key
      .replaceAll("_", " ")
      .replace(/\b\w/g, (letter) => letter.toUpperCase())
  );
}

function getVisitorName(visitor: RecordData): string {
  const firstName = typeof visitor.prenom === "string" ? visitor.prenom : "";
  const lastName = typeof visitor.nom === "string" ? visitor.nom : "";
  return `${firstName} ${lastName}`.trim();
}

function formatMessageDate(value: string | Date): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? String(value)
    : new Intl.DateTimeFormat("fr-FR", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(date);
}

function formatVisitDate(value: unknown): string {
  if (typeof value !== "string") return formatDetailValue(value);
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat("fr-FR", { dateStyle: "long" }).format(date);
}

function getRelatedRecord(value: unknown): RecordData {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as RecordData)
    : {};
}

function formatVisitStatus(value: unknown): string {
  switch (value) {
    case StatutVisite.EN_ATTENTE:
      return "En attente";
    case StatutVisite.EFFECTUEE:
      return "Effectuée";
    case StatutVisite.NON_EFFECTUEE:
      return "Non effectuée";
    default:
      return formatDetailValue(value);
  }
}

export default function RecordDetailPage({
  entity,
}: {
  entity: DetailEntity;
}) {
  const { id: idParam } = useParams();
  const id = Number(idParam);
  const location = useLocation();
  const navigate = useNavigate();
  const isValidId = Number.isInteger(id) && id > 0;
  const navigationState = location.state as { record?: object } | null;
  const [record, setRecord] = React.useState<RecordData | null>(() =>
    navigationState?.record ? toRecord(navigationState.record) : null,
  );
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [isUpdatingStatus, setIsUpdatingStatus] = React.useState(false);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [refreshToken, setRefreshToken] = React.useState(0);

  React.useEffect(() => {
    if (!isValidId) return;

    let isCurrent = true;
    void Promise.resolve().then(async () => {
      setIsLoading(true);
      setError(null);
      try {
        const loadedRecord = await loadRecord(entity, id);
        if (isCurrent) setRecord(loadedRecord);
      } catch (loadError: unknown) {
        if (isCurrent) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Impossible de charger cet élément.",
          );
        }
      } finally {
        if (isCurrent) setIsLoading(false);
      }
    });

    return () => {
      isCurrent = false;
    };
  }, [entity, id, isValidId, refreshToken]);

  const recordId = record ? getRecordId(entity, record) : id;
  const config = entityConfig[entity];
  const isCompletedVisit =
    entity === "visite" && record?.statut === StatutVisite.EFFECTUEE;
  const nestedVisitor =
    record?.visiteur &&
    typeof record.visiteur === "object" &&
    !Array.isArray(record.visiteur)
      ? (record.visiteur as RecordData)
      : entity === "visiteur"
        ? record
        : null;
  const visitorId = Number(nestedVisitor?.id_visiteur ?? record?.id_visiteur);
  const recipientEmail =
    typeof nestedVisitor?.email === "string" ? nestedVisitor.email : "";
  const recipientName = nestedVisitor ? getVisitorName(nestedVisitor) : "";

  const handleDelete = async () => {
    setIsDeleting(true);
    setError(null);
    try {
      await deleteRecord(entity, recordId);
      navigate(config.listPath);
    } catch (deleteError) {
      setError(
        deleteError instanceof Error
          ? deleteError.message
          : `Impossible de supprimer cet ${config.title.toLowerCase()}.`,
      );
      setIsDeleting(false);
    }
  };

  const handleVisitStatus = async (status: StatutVisite) => {
    setIsUpdatingStatus(true);
    setError(null);
    try {
      await updateVisitStatus(recordId, status);
      setRefreshToken((current) => current + 1);
    } catch (statusError) {
      setError(
        statusError instanceof Error
          ? statusError.message
          : "Impossible de modifier le statut de la visite.",
      );
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleMessageStatus = async (status: StatutMessage) => {
    setIsUpdatingStatus(true);
    setError(null);
    try {
      await updateMessageStatus(recordId, status);
      setRefreshToken((current) => current + 1);
    } catch (statusError) {
      setError(
        statusError instanceof Error
          ? statusError.message
          : "Impossible de modifier le statut du message.",
      );
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const message = entity === "message" ? (record as VisitorMessage | null) : null;
  const visitDetails =
    entity === "visite" && record
      ? (() => {
          const visitor = getRelatedRecord(record.visiteur);
          const guide = getRelatedRecord(record.guide);
          const course = getRelatedRecord(record.parcours);
          const slot = getRelatedRecord(record.creneau);
          const visitorName = getVisitorName(visitor);
          const guideName = getVisitorName(guide);
          return [
            ["Date de visite", formatVisitDate(record.date_visite)],
            ["Statut", formatVisitStatus(record.statut)],
            ["Nombre de personnes", formatDetailValue(record.nombre_personnes)],
            ["Visiteur", visitorName || "—"],
            ["E-mail du visiteur", formatDetailValue(visitor.email)],
            ["Téléphone du visiteur", formatDetailValue(visitor.telephone)],
            ["Parcours", formatDetailValue(course.nom)],
            [
              "Créneau",
              slot.heure_debut && slot.heure_fin
                ? `${slot.heure_debut} – ${slot.heure_fin}`
                : "—",
            ],
            ["Guide", guideName || "—"],
          ];
        })()
      : null;
  const conversation = message
    ? [
        {
          id_message: message.id_message,
          contenu: message.contenu,
          date_envoi: message.date_envoi,
          nom: message.nom ?? "Visiteur",
          email: message.email,
          isReply: false,
        },
        ...(message.reponses ?? []).map((reply) => ({
          ...reply,
          nom: reply.nom ?? "Équipe CRI-ERE",
          isReply: true,
        })),
      ].sort(
        (first, second) =>
          new Date(first.date_envoi).getTime() -
          new Date(second.date_envoi).getTime(),
      )
    : [];

  return (
    <PageContainer
      title={`${config.title}${record ? ` #${recordId}` : ""}`}
      breadcrumbs={[
        { title: config.listTitle, path: config.listPath },
        { title: "Détails" },
      ]}
      actions={
        <Button
          startIcon={<ArrowBackIcon />}
          onClick={() => navigate(config.listPath)}
        >
          Retour à la liste
        </Button>
      }
    >
      {(error || !isValidId) && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {isValidId ? error : "Identifiant invalide."}
        </Alert>
      )}
      {!isValidId ? (
        <Alert severity="warning">Aucun élément trouvé.</Alert>
      ) : isLoading && !record ? (
        <Box sx={{ display: "flex", justifyContent: "center", p: 5 }}>
          <CircularProgress />
        </Box>
      ) : record ? (
        <Stack spacing={2}>
          {entity === "visite" && visitDetails ? (
            <Card variant="outlined">
              <CardContent>
                <Grid container spacing={2}>
                  {visitDetails.map(([label, value]) => (
                    <Grid key={label} size={{ xs: 12, sm: 6 }}>
                      <Typography variant="subtitle2" color="text.secondary">
                        {label}
                      </Typography>
                      <Typography sx={{ overflowWrap: "anywhere" }}>
                        {value}
                      </Typography>
                    </Grid>
                  ))}
                </Grid>
              </CardContent>
            </Card>
          ) : entity === "message" && message ? (
            <Card variant="outlined">
              <CardContent>
                <Typography variant="h6" sx={{ mb: 2 }}>
                  Conversation
                </Typography>
                <Stack spacing={2}>
                  {conversation.map((entry) => (
                    <Stack
                      key={entry.id_message}
                      direction="row"
                      spacing={1.5}
                      sx={{
                        alignSelf: entry.isReply ? "flex-start" : "flex-end",
                        flexDirection: entry.isReply ? "row" : "row-reverse",
                        alignItems: "flex-end",
                        maxWidth: "100%",
                      }}
                    >
                      <Avatar
                        sx={{
                          width: 36,
                          height: 36,
                          bgcolor: entry.isReply ? "primary.main" : "success.main",
                        }}
                      >
                        {(entry.nom[0] ?? "?").toUpperCase()}
                      </Avatar>
                      <Paper
                        variant="outlined"
                        sx={{
                          p: 2,
                          maxWidth: { xs: "calc(100% - 48px)", sm: 600 },
                          bgcolor: entry.isReply ? "background.paper" : "action.hover",
                          borderRadius: 2,
                        }}
                      >
                        <Stack
                          direction="row"
                          spacing={1}
                          divider={<Divider orientation="vertical" flexItem />}
                          sx={{ mb: 1, flexWrap: "wrap" }}
                        >
                          <Typography variant="subtitle2">
                            {entry.nom}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {entry.email}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {formatMessageDate(entry.date_envoi)}
                          </Typography>
                        </Stack>
                        <Typography sx={{ whiteSpace: "pre-wrap" }}>
                          {entry.contenu}
                        </Typography>
                      </Paper>
                    </Stack>
                  ))}
                </Stack>
              </CardContent>
            </Card>
          ) : entity === "visiteur" ? (
            <Card variant="outlined">
              <CardContent>
                <Stack direction="row" spacing={2} sx={{ alignItems: "center", mb: 3 }}>
                  <Avatar
                    src={typeof record.photo === "string" ? record.photo : undefined}
                    alt={`Photo de ${getVisitorName(record)}`}
                    sx={{ width: 88, height: 88 }}
                  >
                    {getVisitorName(record).slice(0, 1).toUpperCase()}
                  </Avatar>
                  <Box>
                    <Typography variant="h6">{getVisitorName(record)}</Typography>
                    <Typography variant="body2" color="text.secondary">
                      Photo du visiteur
                    </Typography>
                  </Box>
                </Stack>
                <Grid container spacing={2}>
                  {Object.entries(record)
                    .filter(([key]) => key !== "photo")
                    .map(([key, value]) => (
                      <Grid key={key} size={{ xs: 12, sm: 6 }}>
                        <Typography variant="subtitle2" color="text.secondary">
                          {displayLabel(key)}
                        </Typography>
                        <Typography
                          component={typeof value === "object" ? "pre" : "div"}
                          sx={{
                            m: 0,
                            whiteSpace: "pre-wrap",
                            overflowWrap: "anywhere",
                            fontFamily:
                              typeof value === "object" ? "monospace" : "inherit",
                          }}
                        >
                          {formatDetailValue(value)}
                        </Typography>
                      </Grid>
                    ))}
                </Grid>
              </CardContent>
            </Card>
          ) : (
            <Card variant="outlined">
              <CardContent>
                <Grid container spacing={2}>
                  {Object.entries(record).map(([key, value]) => (
                    <Grid key={key} size={{ xs: 12, sm: 6 }}>
                      <Typography variant="subtitle2" color="text.secondary">
                        {displayLabel(key)}
                      </Typography>
                      <Typography
                        component={typeof value === "object" ? "pre" : "div"}
                        sx={{
                          m: 0,
                          whiteSpace: "pre-wrap",
                          overflowWrap: "anywhere",
                          fontFamily:
                            typeof value === "object" ? "monospace" : "inherit",
                        }}
                      >
                        {formatDetailValue(value)}
                      </Typography>
                    </Grid>
                  ))}
                </Grid>
              </CardContent>
            </Card>
          )}

          <Stack
            direction="row"
            spacing={1}
            useFlexGap
            sx={{ flexWrap: "wrap" }}
          >
            {config.editPath && (
              <Button
                variant="contained"
                startIcon={<EditIcon />}
                disabled={isCompletedVisit}
                title={
                  isCompletedVisit
                    ? "Modification désactivée pour une visite effectuée"
                    : undefined
                }
                onClick={() => navigate(config.editPath!(recordId))}
              >
                Modifier
              </Button>
            )}
            {entity === "visiteur" && (
              <Button
                variant="contained"
                startIcon={<AddIcon />}
                onClick={() =>
                  navigate("/visites/new", { state: { visitor: record } })
                }
              >
                Créer une visite
              </Button>
            )}
            {entity === "visite" && recipientEmail && Number.isInteger(visitorId) && (
              <Button
                startIcon={<EmailOutlinedIcon />}
                onClick={() => setDialogOpen(true)}
              >
                Envoyer un courriel
              </Button>
            )}
            {entity === "visiteur" && recipientEmail && Number.isInteger(visitorId) && (
              <Button
                startIcon={<EmailOutlinedIcon />}
                onClick={() => setDialogOpen(true)}
              >
                Envoyer un courriel
              </Button>
            )}
            {entity === "message" && (
              <Button
                startIcon={<ReplyOutlinedIcon />}
                onClick={() => setDialogOpen(true)}
              >
                Répondre
              </Button>
            )}
            {entity === "visite" &&
              Object.values(StatutVisite).map((status) => (
                <Button
                  key={status}
                  variant={record.statut === status ? "outlined" : "text"}
                  disabled={
                    isUpdatingStatus ||
                    record.statut === status ||
                    isCompletedVisit
                  }
                  onClick={() => void handleVisitStatus(status)}
                >
                  {status.replaceAll("_", " ")}
                </Button>
              ))}
            {entity === "message" &&
              Object.values(StatutMessage).map((status) => (
                <Button
                  key={status}
                  variant={record.statut === status ? "outlined" : "text"}
                  disabled={isUpdatingStatus || record.statut === status}
                  onClick={() => void handleMessageStatus(status)}
                >
                  {status.replaceAll("_", " ")}
                </Button>
              ))}
            <Button
              color="error"
              startIcon={<DeleteIcon />}
              disabled={isDeleting}
              onClick={() => void handleDelete()}
            >
              {isDeleting ? "Suppression…" : "Supprimer"}
            </Button>
          </Stack>
        </Stack>
      ) : (
        <Alert severity="warning">Aucun élément trouvé.</Alert>
      )}

      {entity === "message" && message && (
        <ResponsiveDialog
          mode="reply"
          open={dialogOpen}
          onClose={() => setDialogOpen(false)}
          messageId={recordId}
          content={message.contenu}
          status={message.statut}
          setRefreshToken={setRefreshToken}
          setActionError={setError}
        />
      )}
      {(entity === "visite" || entity === "visiteur") &&
        nestedVisitor &&
        recipientEmail &&
        Number.isInteger(visitorId) && (
          <ResponsiveDialog
            mode="email"
            open={dialogOpen}
            onClose={() => setDialogOpen(false)}
            visitorId={visitorId}
            recipientName={recipientName}
            recipientEmail={recipientEmail}
            setRefreshToken={setRefreshToken}
            setActionError={setError}
          />
        )}
    </PageContainer>
  );
}
