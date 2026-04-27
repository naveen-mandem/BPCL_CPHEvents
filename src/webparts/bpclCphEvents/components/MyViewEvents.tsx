import * as React from "react";
import { useEffect, useState } from "react";
import styles from "./MyViewEvents.module.scss";
//import "@fontsource/inter"; // default (400)
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";

import { EventsService } from "../services/EventsService";

import EventsTable from "./EventsTable";
import CreateEvent from "./CreateEvent";
import EventEditForm from "./EventEditForm";
import PopupModal from "../services/PopupModel";
import PreviewEventModal from "./PreviewEventModal";

/*  same props pattern like News */
export interface IEventsProps {
  sp: any;
  context: any;
}

/*  if you use managed metadata in Events also (optional) */
export interface ITaxonomyFieldValue {
  Label: string;
  TermGuid: string;
  WssId?: number;
}

/* Event Form Interface */
export interface IEventForm {
  Title: string;
  // MainDescription: string;
  Sendmail: boolean;
  DLGroupId?: { results: number[] };
  DLGroup?: any[]; // for loading selected values in edit mode

  /* --- Taxonomy --- */
  EventType: ITaxonomyFieldValue | null;

  /* --- URL --- */
  RelatedSiteURL?: string;

  /* --- Dates --- */
  EventDate: string;
  EventEndDate?: string;

  /* --- People --- */
  AssignTo: number[];
  PendingWith: number[];
  FollowOnActionBy: number[];
  ViewBy: number[];

  /* --- Author --- */
  AuthorId?: number;

  /* --- Thumbnail --- */
  Thumbnail: string;
  ThumbnailCaption: string;

  /* --- Additional Info --- */
  AdditionalInformation1: string;
  AdditionalInformation2: string;
  AdditionalInformation3: string;

  /* --- Comments --- */
  Comments: string;

  /* --- Status --- */
  Status?: string;
}

const MyViewEvents: React.FC<IEventsProps> = ({ sp, context }) => {
  const service = new EventsService(context);

  const [items, setItems] = useState<any[]>([]);
  const [status, setStatus] = useState("Draft");
  const [search, setSearch] = useState("");
    const [isLoading, setIsLoading] = useState(true);


  const [view, setView] = useState<"list" | "create" | "edit">("list");
  const [isSiteAdmin, setIsSiteAdmin] = useState(false);

  const [editId, setEditId] = useState<number | null>(null);

  /*  TermSet IDs (if Events have managed metadata) */
  const [termSetEventTypesId, setTermSetEventTypesId] = useState<string>("");

  /* New selected files */
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);

  /*  Popup msg */
  const [showPopup, setShowPopup] = useState<boolean>(false);
  const [popupMessage, setPopupMessage] = useState<string>("");
  const [popupType, setPopupType] = useState<"success" | "danger" | "confirm">(
    "success",
  );

  /*  Modal preview */
  const [showPreview, setShowPreview] = useState(false);
  const [previewItem, setPreviewItem] = useState<any>(null);
  const [previewAttachments, setPreviewAttachments] = useState<any[]>([]);

  /*  permissions */
  const [canCreateEvent, setCanCreateEvent] = useState(false);

  /*  Attachment Links (for carousel / preview / edit viewmode) */
  const [attachmentLinks, setAttachmentLinks] = useState<
    { FileName: string; ServerRelativeUrl: string }[]
  >([]);

  /*  Form State */
  const [form, setForm] = useState<IEventForm>({
    Title: "",

    // MainDescription: "",

    Sendmail: false,

    EventType: null,

    RelatedSiteURL: "",

    EventDate: "",
    EventEndDate: "",

    AssignTo: [],
    PendingWith: [],
    FollowOnActionBy: [],
    ViewBy: [],

    Thumbnail: "",
    ThumbnailCaption: "",

    AdditionalInformation1: "",
    AdditionalInformation2: "",
    AdditionalInformation3: "",

    Comments: "",

    Status: "Draft",
  });

  /* ---------------- PREVIEW POPUP ---------------- */
  const openPreviewPopup = async (id: number, item?: any) => {
    const links = await service.getAttachmentLinks(id);
    setPreviewAttachments(links);

    setPreviewItem(item ? item : { ...form, Id: id });
    setShowPreview(true);
  };

  const openEditPreviewPopup = async () => {
    if (!editId) return;
    await openPreviewPopup(editId);
  };

  useEffect(() => {
    const loadAdmin = async () => {
      const admin = await service.isCurrentUserSiteAdmin();
      setIsSiteAdmin(admin);
    };

    loadAdmin();
  }, []);

  /* ---------------- LOAD EVENTS ---------------- */

  const loadEvents = async () => {
    try { 

              setIsLoading(true); //  START loading

      const sbu = await service.getCurrentUserSBUFromGraph();

      // 1️ No SBU → block everything
      if (!sbu) {
        setCanCreateEvent(false);
        setItems([]);
        return;
      }

        let teamName = sbu.trim();

      if (teamName === "HRS" || teamName === "HRD" || teamName === "HUMAN RESOURCES") {
        teamName = "HUMAN RESOURCES";
      } 


      // 2️ Validate user is mapped in TeamCMList
      const isValid = await service.isUserPartOfSbuTeam(teamName);

      if (!isValid) {
        setCanCreateEvent(false);
        setItems([]);
        console.log("User not mapped in TeamCMList");
        //showError("User not mapped in TeamCMList.");
        return;
      }

      // 3️ Role-based create permission
      const canCreate = await service.canUserCreateByType(teamName, "Event");
      setCanCreateEvent(canCreate);

      // 4️ Load data (SBU filtering already handled inside service)
      const data = await service.getEventsForCreator(status, 500);

      setItems(data);
    } catch (err) {
      console.log("Error loading event", err);
    }finally {
    setIsLoading(false); //  END loading
  }
  };

  useEffect(() => {
    loadEvents();
  }, [status]);

  /* ---------------- LOAD TERMSET IDS ---------------- */
  useEffect(() => {
    (async () => {
      try {
        // change "EventTypes" termset name based on your term store
        const eventTypesId = await service.getTermSetId("EventType");
        setTermSetEventTypesId(eventTypesId);
      } catch (e) {
        console.log(" TermSetId load error", e);
      }
    })();
  }, []);

  /* ---------------- OPEN EDIT ---------------- */
  const openEdit = async (item: any) => {
    setThumbnailFile(null);

    setEditId(item.Id);

    setForm({
      Title: item.Title || "",

      // MainDescription: item.MainDescription || item.Description || "",

      Sendmail: item.Sendmail || false,

      DLGroupId: item.DLGroupId ? { results: item.DLGroupId } : { results: [] },
      DLGroup: item.DLGroup || [],

      EventType: item.EventType || null,
      // ConfidentialityIndex: item.ConfidentialityIndex || null,
      // ArchivalPolicy: item.ArchivalPolicy || null,

      RelatedSiteURL: item.RelatedSiteURL?.Url || "",

      EventDate: item.EventDate ? item.EventDate.split("T")[0] : "",
      EventEndDate: item.EventEndDate ? item.EventEndDate.split("T")[0] : "",

      AssignTo: item.AssignToId ? [item.AssignToId] : [],
      PendingWith: item.PendingWithId ? [item.PendingWithId] : [],
      FollowOnActionBy: item.FollowOnActionById
        ? [item.FollowOnActionById]
        : [],
      ViewBy: item.ViewById ? [item.ViewById] : [],

      AuthorId: item.AuthorId || item.Author?.Id || null,

      Thumbnail: item.Thumbnail || "",
      ThumbnailCaption: item.ThumbnailCaption || "",

      AdditionalInformation1: item.AdditionalInformation1 || "",
      AdditionalInformation2: item.AdditionalInformation2 || "",
      AdditionalInformation3: item.AdditionalInformation3 || "",

      Comments: item.Comments || "",

      Status: item.Status || "Draft",
    });

    // setOldThumbnail(item.Thumbnail || "");

    //  Load attachments
    const links = await service.getAttachmentLinks(item.Id);
    setAttachmentLinks(links);

    setView("edit");
  };

  const showError = (msg: string) => {
    setPopupType("danger");
    setPopupMessage(msg);
    setShowPopup(true);
  };

  /* ---------------- SAVE DRAFT ---------------- */
  const saveDraft = async () => {
    if (!editId) {
      setPopupType("danger");
      setPopupMessage("Please save event first.");
      setShowPopup(true);
      return;
    }

    const currentUserId = await service.getCurrentUserId();

    // If logged-in user is PendingWith → Approver saving
    const isApproverSaving = form.PendingWith?.[0] === currentUserId;

    const payload: any = {
      Title: form.Title,

      // MainDescription: form.MainDescription,

      Sendmail: form.Sendmail,

      DLGroupId: form.DLGroupId?.results || [],

      EventType: form.EventType
        ? {
            Label: form.EventType.Label,
            TermGuid: form.EventType.TermGuid,
            WssId: -1,
          }
        : null,

      EventDate: form.EventDate ? new Date(form.EventDate).toISOString() : null,

      RelatedSiteURL: form.RelatedSiteURL
        ? {
            Url: form.RelatedSiteURL,
            Description: form.RelatedSiteURL,
          }
        : null,

      EventEndDate: form.EventEndDate
        ? new Date(form.EventEndDate).toISOString()
        : null,

      AssignToId: form.AssignTo?.[0] || null,
      PendingWithId: isApproverSaving
        ? form.PendingWith?.[0] || null
        : form.AssignTo?.[0] || null,
      FollowOnActionById: form.FollowOnActionBy?.[0] || null,

      ViewById: form.ViewBy?.[0] || null,

      Thumbnail: thumbnailFile ? thumbnailFile.name : form.Thumbnail,
      ThumbnailCaption: form.ThumbnailCaption,

      AdditionalInformation1: form.AdditionalInformation1,
      AdditionalInformation2: form.AdditionalInformation2,
      AdditionalInformation3: form.AdditionalInformation3,

      Comments: form.Comments,
    };

    //  Only Creator should change to Draft
    if (!isApproverSaving) {
      payload.Status = "Draft";
    }

    //  SAVE EVENT
    await service.updateEvent(editId, payload);

    await new Promise((r) => setTimeout(r, 300));
    const newFiles: File[] = [];

    if (thumbnailFile) newFiles.push(thumbnailFile);

    if (newFiles.length > 0) {
      await service.uploadAttachments(editId, newFiles);
    }

    /* ---------- Reload attachments ---------- */
    const links = await service.getAttachmentLinks(editId);
    setAttachmentLinks(links);

    /* ---------- Popup ---------- */
    const formatRequestNumber = (id: number) => {
      if (!id) return "-";
      const padded = ("00000000" + id.toString()).slice(-8);
      return `RQ${padded}`;
    };

    setPopupType("success");
    setPopupMessage(
      `Request Number: ${formatRequestNumber(editId)} saved successfully.`,
    );
    setShowPopup(true);

    // setView("list");
    // loadEvents();
  };

  /* ---------------- SUBMIT EVENT ---------------- */
  const submitEvent = async () => {
    if (!editId) return;

    /* ---------- REQUIRED FIELD VALIDATION (ONLY ON SUBMIT) ---------- */

    if (!form.Title?.trim()) return showError("Title is required");
      if (form.Title.length > 255) {
      return showError("Title should not exceed 255 characters."); 
          } 
    // if (!form.MainDescription || form.MainDescription === "<p><br></p>")
    //   return showError("Description is required");
    if (!form.DLGroupId?.results?.length)
      return showError("DL Group is required");
    if (!form.EventType) return showError("Event Type is required");

    if (!form.EventDate) return showError("Event From Date is required");
    if (!form.EventEndDate) return showError("Event To Date is required");

    /* ---------- DATE VALIDATION ---------- */

    if (!form.EventDate || !form.EventEndDate) return;

    const from = new Date(form.EventDate);
    const to = new Date(form.EventEndDate);

    // remove time part for correct comparison
    from.setHours(0, 0, 0, 0);
    to.setHours(0, 0, 0, 0);

    if (to < from) {
      return showError("Event To Date cannot be earlier than Event From Date");
    }

    if (!form.AssignTo?.length) return showError("Approver is required");
    if (!form.FollowOnActionBy?.length)
      return showError("Content Manager is required");

    if (!form.Thumbnail && !thumbnailFile)
      return showError("Thumbnail is required (less than [] 2MB)");

    await service.updateEvent(editId, {
      Title: form.Title,

      // MainDescription: form.MainDescription,

      Sendmail: form.Sendmail,

      DLGroupId: form.DLGroupId?.results || [],

      EventType: form.EventType
        ? service.getTaxonomyValue(form.EventType)
        : null,

      EventDate: form.EventDate ? new Date(form.EventDate).toISOString() : null,
      RelatedSiteURL: form.RelatedSiteURL
        ? {
            Url: form.RelatedSiteURL,
            Description: form.RelatedSiteURL,
          }
        : null,

      EventEndDate: form.EventEndDate
        ? new Date(form.EventEndDate).toISOString()
        : null,

      AssignToId: form.AssignTo?.[0] || null,
      PendingWithId: form.AssignTo?.[0] || null,
      FollowOnActionById: form.FollowOnActionBy?.[0] || null,

      ViewById: form.ViewBy?.[0] || null,

      Thumbnail: thumbnailFile ? thumbnailFile.name : form.Thumbnail,
      ThumbnailCaption: form.ThumbnailCaption,

      AdditionalInformation1: form.AdditionalInformation1,
      AdditionalInformation2: form.AdditionalInformation2,
      AdditionalInformation3: form.AdditionalInformation3,

      Comments: form.Comments,

      Status: "PendingWithLM",
    });

    await new Promise((r) => setTimeout(r, 300));
    const newFiles: File[] = [];

    if (thumbnailFile) newFiles.push(thumbnailFile);

    if (newFiles.length > 0) {
      await service.uploadAttachments(editId, newFiles);
    }

    const formatRequestNumber = (id: number) => {
      if (!id) return "-";
      const padded = ("00000000" + id.toString()).slice(-8);
      return `RQ${padded}`;
    };

    setPopupType("success");
    setPopupMessage(
      `Request Number: ${formatRequestNumber(editId)} submitted successfully.`,
    );
    setShowPopup(true);

    loadEvents();
    setView("list");
  };

  return (
    <div className={styles.wrapper}>
      {/* LIST */}
      {view === "list" && (
        <EventsTable
          context={context} //  ADD THIS LINE
          items={items}
                      isLoading={isLoading}

          selectedStatus={status}
          isSiteAdmin={isSiteAdmin}
          search={search}
          onStatusChange={setStatus}
          onSearchChange={setSearch}
          onEdit={openEdit}
          onCreate={() => {
            setView("create");
          }}
          canCreateEvent={canCreateEvent}
          onPreviewPopup={(item: any) => openPreviewPopup(item.Id, item)}
        />
      )}

      {/* CREATE */}
      {view === "create" && (
        <CreateEvent
          service={service}
          context={context}
          form={form}
          setForm={setForm}
          onBack={() => {
            setView("list");
          }}
          termSetEventTypesId={termSetEventTypesId}
          onEditAfterSave={async (newId: number) => {
            await loadEvents();

            const latest = await service.getEventsForCreator("All", 500); 
            const createdItem = latest.find((x: any) => x.Id === newId);

            if (createdItem) {
              await openEdit(createdItem);
            } else {
              setEditId(newId);
              setView("edit");
            }
          }}
        />
      )}

      {/* EDIT (same form = edit + viewmode using isViewMode) */}
      {view === "edit" && (
        <EventEditForm
          service={service}
          context={context}
          form={form}
          setForm={setForm}
          editId={editId}
          onBack={async () => {
            await loadEvents();
            setView("list");
          }}
          refreshList={loadEvents} //refresh
          onPreviewPopup={openEditPreviewPopup}
          onSaveDraft={saveDraft}
          onSubmit={submitEvent}
          termSetEventTypesId={termSetEventTypesId}
          setThumbnailFile={setThumbnailFile}
          thumbnailFile={thumbnailFile}
          attachmentLinks={attachmentLinks}
        />
      )}

      {/* Modal PREVIEW */}
      <PreviewEventModal
        show={showPreview}
        onClose={() => setShowPreview(false)}
        item={previewItem}
        attachments={previewAttachments}
      />
      {/* Msg */}
      <PopupModal
        show={showPopup}
        type={popupType}
        message={popupMessage}
        onClose={() => setShowPopup(false)}
      />
    </div>
  );
};

export default MyViewEvents;
 