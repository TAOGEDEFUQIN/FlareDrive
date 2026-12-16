import type { ReactElement } from "react";
import AudioFileIcon from "@mui/icons-material/AudioFile";
import FolderZipOutlinedIcon from "@mui/icons-material/FolderZipOutlined";
import FolderIcon from "@mui/icons-material/Folder";
import GridOnIcon from "@mui/icons-material/GridOn";
import ImageIcon from "@mui/icons-material/Image";
import InsertDriveFileOutlinedIcon from "@mui/icons-material/InsertDriveFileOutlined";
import PdfIcon from "@mui/icons-material/PictureAsPdf";
import SlideshowIcon from "@mui/icons-material/Slideshow";
import TextSnippetIcon from "@mui/icons-material/TextSnippet";
import VideoFileIcon from "@mui/icons-material/VideoFile";

export type MimeKind =
  | "image"
  | "video"
  | "audio"
  | "pdf"
  | "text"
  | "doc"
  | "sheet"
  | "slide"
  | "archive"
  | "folder"
  | "other";

const KIND_ICONS: Record<MimeKind, ReactElement> = {
  image: <ImageIcon fontSize="large" />,
  video: <VideoFileIcon fontSize="large" />,
  audio: <AudioFileIcon fontSize="large" />,
  pdf: <PdfIcon fontSize="large" />,
  text: <TextSnippetIcon fontSize="large" />,
  doc: <TextSnippetIcon fontSize="large" />,
  sheet: <GridOnIcon fontSize="large" />,
  slide: <SlideshowIcon fontSize="large" />,
  archive: <FolderZipOutlinedIcon fontSize="large" />,
  folder: <FolderIcon fontSize="large" />,
  other: <InsertDriveFileOutlinedIcon fontSize="large" />,
};

function MimeIcon({
  contentType,
  kind,
}: {
  contentType?: string;
  kind?: MimeKind;
}) {
  if (kind && KIND_ICONS[kind]) return KIND_ICONS[kind];
  if (typeof contentType !== "string")
    return <InsertDriveFileOutlinedIcon fontSize="large" />;

  return contentType.startsWith("image/") ? (
    <ImageIcon fontSize="large" />
  ) : contentType.startsWith("audio/") ? (
    <AudioFileIcon fontSize="large" />
  ) : contentType.startsWith("video/") ? (
    <VideoFileIcon fontSize="large" />
  ) : contentType === "application/pdf" ? (
    <PdfIcon fontSize="large" />
  ) : ["application/zip", "application/gzip"].includes(contentType) ? (
    <FolderZipOutlinedIcon fontSize="large" />
  ) : contentType.startsWith("text/") ? (
    <TextSnippetIcon fontSize="large" />
  ) : contentType === "application/x-directory" ? (
    <FolderIcon fontSize="large" />
  ) : (
    <InsertDriveFileOutlinedIcon fontSize="large" />
  );
}

export default MimeIcon;
