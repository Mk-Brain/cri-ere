import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import ExploreOffRoundedIcon from "@mui/icons-material/ExploreOffRounded";
import HomeRoundedIcon from "@mui/icons-material/HomeRounded";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { Link, useNavigate } from "react-router";

export const ErrorPage = () => {
  const navigate = useNavigate();

  return (
    <Box
      component="main"
      sx={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        boxSizing: "border-box",
        px: 2,
        py: 5,
        background:
          "radial-gradient(circle at 50% 35%, rgba(25, 118, 210, 0.1), transparent 28rem)",
        bgcolor: "background.default",
      }}
    >
      <Paper
        elevation={0}
        sx={{
          width: "100%",
          maxWidth: 560,
          boxSizing: "border-box",
          p: { xs: 3, sm: 5 },
          textAlign: "center",
          border: 1,
          borderColor: "divider",
          borderRadius: 4,
          bgcolor: "background.paper",
        }}
      >
        <Box
          sx={{
            width: 76,
            height: 76,
            mx: "auto",
            mb: 2,
            display: "grid",
            placeItems: "center",
            borderRadius: "50%",
            color: "primary.main",
            bgcolor: "action.hover",
          }}
        >
          <ExploreOffRoundedIcon sx={{ fontSize: 38 }} />
        </Box>

        <Typography
          component="p"
          variant="overline"
          color="primary.main"
          sx={{ fontWeight: 800, letterSpacing: 2 }}
        >
          Erreur 404
        </Typography>
        <Typography component="h1" variant="h4" sx={{ mt: 0.5, fontWeight: 700 }}>
          Page introuvable
        </Typography>
        <Typography color="text.secondary" sx={{ mt: 1.5, lineHeight: 1.7 }}>
          Cette page n’existe pas ou a été déplacée. Vérifiez l’adresse ou
          retournez à votre espace de gestion.
        </Typography>

        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={1.5}
          sx={{ justifyContent: "center", mt: 4 }}
        >
          <Button
            component={Link}
            to="/visites"
            variant="contained"
            startIcon={<HomeRoundedIcon />}
            size="large"
          >
            Retour aux visites
          </Button>
          <Button
            variant="outlined"
            startIcon={<ArrowBackRoundedIcon />}
            size="large"
            onClick={() => navigate(-1)}
          >
            Page précédente
          </Button>
        </Stack>
      </Paper>
    </Box>
  );
};
