import * as React from "react";
import { useEffect, useState, useRef } from "react";
//import "@fontsource/inter"; // default (400)
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";

import { Form, Row, Col, Card, Button } from "react-bootstrap";
import styles from "./MyViewEvents.module.scss";
import PopupModal from "../services/PopupModel";
import PeoplePickerCustom, { Option } from "../services/PeoplePicker";
import { EventsService } from "../services/EventsService";

import { TaxonomyPicker } from "@pnp/spfx-controls-react/lib/TaxonomyPicker";
import { IPickerTerms } from "@pnp/spfx-controls-react/lib/TaxonomyPicker";

// import * as ReactQuill from "react-quill";
// import "react-quill/dist/quill.snow.css";

// const QuillEditor = (ReactQuill as any).default;

// const modules = {
//   toolbar: [
//     [{ header: [1, 2, 3, 4, 5, 6, false] }],
//     ["bold", "italic", "underline", "strike"],
//     [{ color: [] }, { background: [] }],
//     [{ script: "sub" }, { script: "super" }],
//     [{ list: "ordered" }, { list: "bullet" }],
//     [{ indent: "-1" }, { indent: "+1" }],
//     [{ align: [] }],
//     ["link", "image", "video", "code-block"],
//     ["clean"],
//   ],
// };

// const formats = [
//   "header",
//   "bold",
//   "italic",
//   "underline",
//   "strike",
//   "color",
//   "background",
//   "script",
//   "list",
//   "bullet",
//   "indent",
//   "align",
//   "link",
//   "image",
//   "video",
//   "code-block",
// ];

interface Props {
  context: any;
  form: any;
  setForm: (data: any) => void;

  onBack: () => void;
  onSaveDraft: () => Promise<void>;
  onSubmit: () => Promise<void>;
  onPreviewPopup: () => void;

  editId: number | null;

  refreshList?: () => Promise<void>;

  service: EventsService;
  termSetEventTypesId: string;
  termSetConfidentialityId?: string;
  termSetArchivalPolicyId?: string;

  setThumbnailFile: React.Dispatch<React.SetStateAction<File | null>>;
  thumbnailFile: File | null;

  attachmentLinks: { FileName: string; ServerRelativeUrl: string }[];
}

const EventEditForm: React.FC<Props> = ({
  context,
  form,
  setForm,
  editId,
  onBack,
  refreshList,
  onSaveDraft,
  onSubmit,
  termSetEventTypesId,
  attachmentLinks,
  service,
  onPreviewPopup,
  termSetConfidentialityId,
  termSetArchivalPolicyId,
  setThumbnailFile,
  thumbnailFile,
}) => {
  // dropdown data like CreateEvent
  const [approvers, setApprovers] = useState<any[]>([]);
  //const [selectedApprover, setSelectedApprover] = useState<string>("");

  const [contentManagers, setContentManagers] = useState<any[]>([]);
  const [selectedContentManager, setSelectedContentManager] =
    useState<string>("");

  // ViewBy custom picker
  const [viewBy, setViewBy] = useState<Option | null>(null);
  const [dlGroups, setDlGroups] = useState<Option[]>([]);

  const [isEventCreator, setIsEventCreator] = useState(false);
  const [isApprover, setIsApprover] = useState(false);
  const [isPrimaryCM, setIsPrimaryCM] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<number>(0);

  // const [eventTypeOptions, setEventTypeOptions] = useState<
  //   { key: string; text: string }[]
  // >([]);
  // const [selectedEventTypeKey, setSelectedEventTypeKey] = useState<string>("");

  const [eventType, setEventType] = useState<IPickerTerms>([]);

  const [urlError, setUrlError] = useState<string>("");
  //const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  // const [oldThumbnail, setOldThumbnail] = useState<string>("");

  const [showPopup, setShowPopup] = useState(false);
  const [popupType, setPopupType] = useState<"success" | "danger" | "confirm">(
    "success",
  );
  const [popupMessage, setPopupMessage] = useState("");
  const [confirmAction, setConfirmAction] = useState<
    (() => Promise<void>) | null
  >(null);

  const commentRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const adjustHeight = (textarea: HTMLTextAreaElement | null) => {
      if (textarea) {
        textarea.style.height = "auto";
        textarea.style.height = textarea.scrollHeight + "px";
      }
    };

    adjustHeight(commentRef.current);
  }, []);

  // useEffect(() => {
  //   const loadEventTypes = async () => {
  //     if (!termSetEventTypesId) return;
  //     const terms = await service.getTermSetTerms(termSetEventTypesId);
  //     // setEventTypeOptions(terms);
  //   };
  //   loadEventTypes();
  // }, [termSetEventTypesId]);

  // useEffect(() => {
  //   if (form?.EventType?.TermGuid) {
  //     setSelectedEventTypeKey(form.EventType.TermGuid);
  //   }
  // }, [form?.EventType?.TermGuid]);

  const getTermNameByGuid = async (guid: string): Promise<string> => {
    try {
      const items = await service.sp.web.lists
        .getByTitle("TaxonomyHiddenList")
        .items.filter(`IdForTerm eq '${guid}'`)
        .select("Term")
        .top(1)();

      return items?.[0]?.Term || "";
    } catch (e) {
      console.log("HiddenList term fetch error", e); 
      return ""; 
    }
  };  

  useEffect(() => {
    const loadeventTypeTerm = async () => {
      if (form?.EventType?.TermGuid && termSetEventTypesId) {
        const termName = await getTermNameByGuid(form.EventType.TermGuid);

        if (!termName) return;

        //  Set picker selected value
        setEventType([
          {
            key: form.EventType.TermGuid,
            name: termName, // REAL TERM LABEL
            path: `${termSetEventTypesId}|${termName}`,
            termSet: termSetEventTypesId,
          },
        ]);

        //  Also update form so save uses correct label
        setForm((prev: any) => ({
          ...prev,
          eventTypes: {
            Label: termName,
            TermGuid: form.EventType.TermGuid,
          },
        }));
      } else {
        setEventType([]);
      }
    }; 

    loadeventTypeTerm();
  }, [form?.EventType?.TermGuid, termSetEventTypesId]);

  // load approvers + content managers + role checks + ViewBy defaults
  useEffect(() => {
    const loadPeopleData = async () => {
      try {
        //  Get current user's Team dynamically

        const sbu = await service.getCurrentUserSBUFromGraph();

           let teamName = sbu.trim();

  if (teamName === "HRS" || teamName === "HRD" || teamName === "HUMAN RESOURCES") {
        teamName = "HUMAN RESOURCES";
  } 
 
        if (!teamName) {
          console.log("No SBU mapped");
          return;
        }


        //  Validate mapping
        const isValid = await service.isUserPartOfSbuTeam(teamName);

        if (!isValid) {
          console.log("User not mapped in TeamCMList");
          showActionPopup("User not mapped in TeamCMList.", "danger");

          return;
        }

        const currentUserId = await service.getCurrentUserId();
        // --- Save current user id ---
        setCurrentUserId(currentUserId);

        // --- Role checks FIRST ---
        const creator = await service.isCurrentUserEventCreator();
        setIsEventCreator(creator);

        //const approver = await service.isCurrentUserApprover(teamName);
        // setIsApprover(approver);

        const profileInfo = await service.getLoggedInUserProfileInfo();
        const managerUser = profileInfo?.reportingManagerUser;

        // // Check if logged-in user IS manager
        // const isManager = managerUser?.Id === currentUserId;

        // // Existing team approver check
        const approverFromTeam = await service.isCurrentUserApprover(teamName);

        // // FINAL — Manager also acts as Approver
        // setIsApprover(approverFromTeam || isManager);

        //          const isRealApprover =
        //   approver ||
        //   form.PendingWith?.[0] === currentUserId;

        // setIsApprover(isRealApprover);

        //         const isRealApprover = form.AssignTo?.[0];
        // setIsApprover(isRealApprover);
        const isAssignedApprover = form.AssignTo?.[0] === currentUserId;

        setIsApprover(approverFromTeam || isAssignedApprover);

        //setIsApprover(form.AssignTo?.[0] === currentUserId);

        const cm = await service.isCurrentUserPrimaryContentManager(teamName);
        setIsPrimaryCM(cm);
        // check role end

        // setting dropdown

        const appr = await service.getApproversByTeam(teamName);

        if (managerUser?.Id) {
          const alreadyExists = appr.some((u: any) => u.Id === managerUser.Id);
          if (!alreadyExists) {
            appr.unshift(managerUser); // add manager at top
          }
        }

        

        const itemAuthorId = form?.AuthorId || null;

        // Remove only creator from dropdown
        let finalApprovers = appr.filter((u: any) => u.Id !== itemAuthorId);

        //  Ensure PendingWith user exists in dropdown
        const pendingId = form?.AssignTo?.[0];

        if (pendingId) {
          const exists = finalApprovers.some((u: any) => u.Id === pendingId);

          if (!exists) {
            try {
              const pendingUser =
                await service.sp.web.siteUsers.getById(pendingId)();
              finalApprovers.unshift(pendingUser);
            } catch (e) {
              console.log("Pending user load error", e);
            }
          }
        }

        setApprovers(finalApprovers);

        // --- Load Content Managers ---
        const cms = await service.getContentManagersByTeam(teamName);
        setContentManagers(cms);

        //  Restore selected values
        // if (form.AssignTo?.length > 0) {
        //   setSelectedApprover(String(form.AssignTo[0]));
        // }

        if (form.FollowOnActionBy?.length > 0) {
          setSelectedContentManager(String(form.FollowOnActionBy[0]));
        }

        //  Load ViewBy user/group
        if (form.ViewBy?.length > 0) {
          const id = Number(form.ViewBy[0]);

          try {
            const user = await service.sp.web.siteUsers.getById(id)();

            setViewBy({
              label: `${user.Title}${user.Email ? ` (${user.Email})` : ""}`,
              value: user.Id,
              type: "User",
              title: user.Title,
              email: user.Email,
              loginName: user.LoginName,
            });
          } catch (err) {
            try {
              const group = await service.sp.web.siteGroups.getById(id)();

              setViewBy({
                label: `${group.Title} (Group)`,
                value: group.Id,
                type: "Group",
                title: group.Title,
              });
            } catch (e) {
              console.log("ViewBy load error (user/group)", e);
              setViewBy(null);
            }
          }
        }

        //  Load DLGroup (for edit mode binding)
        if (form.DLGroup?.length) {
          setDlGroups(
            form.DLGroup.map((g: any) => ({
              id: g.Id,
              key: g.Id,
              value: g.Id,
              label: `${g.Title} (Group)`,
              type: "Group",
              title: g.Title,
              loginName: g.LoginName || g.Title,
            })),
          );
        }
      } catch (e) {
        console.log("People load error", e);
      }
    };

    loadPeopleData();
  }, [form?.AuthorId, form?.AssignTo, form?.FollowOnActionBy, form?.Status]);

  const pendingWithId = form.PendingWith?.[0] || null;
  const isPendingWithMe = pendingWithId === currentUserId;
  const assignedtoId = form.AssignTo?.[0] || null;

  //const FollowOnActionById = form.FollowOnActionBy?.[0] || null; 

  const currentStatus = (form.Status || "").toString().trim().toLowerCase();

  // ---------------- STATUS ----------------

  const isDraft = currentStatus === "draft";
  const isPendingCreator = currentStatus === "pendingwithcreator";
  const isPendingLM = currentStatus === "pendingwithlm";
  const isPendingCM = currentStatus === "pendingwithcm";

  const isFinalStatus =
    currentStatus === "rejected" || currentStatus === "published";

  // ---------------- CREATOR ----------------
  //const canCreatorEdit = isEventCreator && (isDraft || isPendingCreator);
  const canCreatorEdit =
    isEventCreator &&
    form.AuthorId === currentUserId &&
    (isDraft || isPendingCreator);

  // ---------------- LM ----------------
  const canShowLMButtons = isPendingLM && isApprover && isPendingWithMe;

  // ---------------- CM ----------------
  const canShowCMButtons = isPendingCM && isPrimaryCM && isPendingWithMe;
  //const canShowCMButtons = isPendingCM && isPendingWithMe;

  const isCMOwnDraft =
    isPrimaryCM && form.AuthorId === currentUserId && isDraft;

  // ---------------- SAVE ----------------
  const canShowSaveButton =
    !isFinalStatus && (canCreatorEdit || canShowLMButtons || isCMOwnDraft);

  // ---------------- SUBMIT (ONLY CREATOR+ cm) ----------------
  //const canShowSubmitButton = !isFinalStatus && canCreatorEdit;
  const canShowSubmitButton =
    !isFinalStatus && (canCreatorEdit || isCMOwnDraft);

  // ---------------- DELETE ----------------
  const canShowDeleteButton =
    !isFinalStatus && (canCreatorEdit || canShowLMButtons || isCMOwnDraft);

  // ---------------- APPROVE / REJECT ----------------
  const canShowApproveRejectButtons =
    !isFinalStatus && (canShowLMButtons || canShowCMButtons);

  // ---------------- FIELD EDITABLE ----------------
  //const canEditFields = canCreatorEdit || canShowLMButtons || canShowCMButtons;
  const canEditFields = canCreatorEdit || canShowLMButtons;

  const disableWorkflowDropdowns = !canEditFields || canShowLMButtons;

  // ---------------- COMMENT EDIT ----------------

  // CM can edit comment only when PendingWithCM and assigned to them
  const canCMEditComment =
    isPrimaryCM && isPendingCM && isPendingWithMe && !isFinalStatus;

  // Final comment permission
  const canEditComment = canEditFields || canCMEditComment;

  const formatRequestNumber = (id: number | null) => {
    if (!id) return "-";
    const padded = ("00000000" + id.toString()).slice(-8);
    return `RQ${padded}`;
  };

  const showActionPopup = (
    msg: string,
    type: "success" | "danger" = "success",
  ) => {
    setPopupType(type);
    setPopupMessage(`Request Number: ${formatRequestNumber(editId)} - ${msg}`);
    setShowPopup(true);
  };

  // Approve

  const onApprove = async () => {
    if (!editId) return;

    try {
      // LM / Approver
      if (isApprover && isPendingLM && isPendingWithMe) {
        if (!editId) return;
         const approverId = form.AssignTo?.[0] || null;
      const cmId = form.FollowOnActionBy?.[0] || null;
      const isSamePerson = approverId && cmId && approverId === cmId;

        // Save ALL fields + move workflow in ONE update
        await service.updateEvent(editId, {
          Title: form.Title,

          // MainDescription: form.MainDescription,

          Sendmail: form.Sendmail,

          DLGroupId: form.DLGroupId?.results || [],

          EventType: form.EventType
            ? service.getTaxonomyValue(form.EventType)
            : null,

          EventDate: form.EventDate
            ? new Date(form.EventDate).toISOString()
            : null,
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
          FollowOnActionById: form.FollowOnActionBy?.[0] || null,

          ViewById: form.ViewBy?.[0] || null,

          Thumbnail: thumbnailFile ? thumbnailFile.name : form.Thumbnail,
          ThumbnailCaption: form.ThumbnailCaption,

          AdditionalInformation1: form.AdditionalInformation1,
          AdditionalInformation2: form.AdditionalInformation2,
          AdditionalInformation3: form.AdditionalInformation3,

          Comments: form.Comments,

          // //  Workflow Move
          // Status: "PendingWithCM",
          // PendingWithId: FollowOnActionById ? Number(FollowOnActionById) : null,
          // Workflow decision
        Status: isSamePerson ? "Published" : "PendingWithCM",
        PublishedDate: isSamePerson ? new Date().toISOString() : null,
        PendingWithId: isSamePerson ? null : cmId,
        });

        await new Promise((r) => setTimeout(r, 300));
        const newFiles: File[] = [];

        if (thumbnailFile) newFiles.push(thumbnailFile);

        if (newFiles.length > 0) {
          await service.uploadAttachments(editId, newFiles);
        }

        // showActionPopup("Approved Successfully");
        showActionPopup(
        isSamePerson
          ? "Published Successfully"
          : "Approved Successfully"
      );
        return;
      }

      // CM → Publish
      if (isPrimaryCM && isPendingCM && isPendingWithMe) {
        await service.updateEvent(editId, {
          Status: "Published",
          PublishedDate: new Date().toISOString(),

          PendingWithId: null,
        });

        showActionPopup("Published Successfully");

        return;
      }

      showActionPopup("You are not allowed to Approve.", "danger");
    } catch (e) {
      console.log("Approve error:", e);
      showActionPopup("Approve failed.", "danger");
    }
  };

  const onReject = async () => {
    if (!editId) return;

    if (!form.Comments || !form.Comments.trim()) {
      setPopupType("danger");
      setPopupMessage("Comment is required before this action.");
      setShowPopup(true);
      return;
    }

    setPopupType("confirm");
    setPopupMessage(
      `Request Number: ${formatRequestNumber(editId)} - Are you sure you want to Reject this Event?`,
    );

    setConfirmAction(() => async () => {
      try {
        // await updateStatus("Rejected");
        await service.updateEvent(editId, {
          Status: "Rejected",
          PendingWithId: null,
          Comments: form.Comments,
        });
        setPopupType("success");
        setPopupMessage(
          `Request Number: ${formatRequestNumber(editId)} - Rejected Successfully.`,
        );
        setShowPopup(true);
      } catch (e) {
        console.log(" reject error:", e);
        setPopupType("danger");
        setPopupMessage(
          `Request Number: ${formatRequestNumber(editId)} - reject failed.`,
        );
        setShowPopup(true);
      }
    });

    setShowPopup(true);
  };

  // Delete
  const onDelete = async () => {
    if (!editId) return;

    setPopupType("confirm");
    setPopupMessage(
      `Request Number: ${formatRequestNumber(editId)} - Are you sure you want to delete this Event permanently?`,
    );

    setConfirmAction(() => async () => {
      try {
        await service.deleteEventPermanently(editId);

        setPopupType("success");
        setPopupMessage(
          `Request Number: ${formatRequestNumber(editId)} - Deleted permanently.`,
        );
        setShowPopup(true);
      } catch (e) {
        console.log(" delete error:", e);
        setPopupType("danger");
        setPopupMessage(
          `Request Number: ${formatRequestNumber(editId)} - Delete failed.`,
        );
        setShowPopup(true);
      }
    });

    setShowPopup(true);
  };

  // ReAssign (with Confirm)
  const onReAssign = async () => {
    if (!editId) return;

    if (!form.Comments || !form.Comments.trim()) {
      setPopupType("danger");
      setPopupMessage("Comment is required before this action.");
      setShowPopup(true);
      return;
    }

    const creatorId = form.AuthorId;
    const approverId = assignedtoId;

    if (!creatorId || !approverId) {
      showActionPopup("CreatorId or approverId not found.", "danger");
      return;
    }

    // Show confirm popup
    setPopupType("confirm");
    setPopupMessage(
      `Request Number: ${formatRequestNumber(
        editId,
      )} - Are you sure you want to Re-Assign this Request?`,
    );

    setConfirmAction(() => async () => {
      try {
        // --- LM → Send back to Creator ---
        if (isApprover && isPendingLM && isPendingWithMe) {
          await service.updateEvent(editId, {
            Status: "PendingWithCreator",
            PendingWithId: creatorId,
            Comments: form.Comments,
          });
        }

        // --- CM → Send back to LM ---
        else if (isPrimaryCM && isPendingCM && isPendingWithMe) {
          await service.updateEvent(editId, {
            Status: "PendingWithLM",
            PendingWithId: approverId,
            Comments: form.Comments,
            IsReassigned: true,
          });
        }

        // 🔹 IMPORTANT — reset confirm state first
        setConfirmAction(null);

        // 🔹 Show success popup (this was missing before)
        setPopupType("success");
        setPopupMessage(
          `Request Number: ${formatRequestNumber(
            editId,
          )} - Re-Assigned Successfully.`,
        );
        setShowPopup(true);
      } catch (e) {
        console.log("ReAssign error:", e);
        setConfirmAction(null);
        setPopupType("danger");
        setPopupMessage(
          `Request Number: ${formatRequestNumber(editId)} - Re-Assign failed.`,
        );
        setShowPopup(true);
      }
    });

    setShowPopup(true);
  };

  /* ================= UI ================= */
  const isValidUrl = (url: string): boolean => {
    if (!url) return false;

    const pattern = new RegExp(
      "^(https?:\\/\\/)" +
        '((([a-zA-Z0-9$-_@.&+!*"(),]|(%[0-9a-fA-F][0-9a-fA-F]))+\\.)+' +
        "([a-zA-Z]{2,}))" +
        "(\\:[0-9]{1,5})?" +
        "(\\/.*)?$",
      "i",
    );

    return pattern.test(url.trim());
  };

  // const validateImageRatio = (
  //   file: File,
  //   expectedRatio = 9 / 16,
  // ): Promise<boolean> => {
  //   return new Promise((resolve) => {
  //     const img = new Image();
  //     const url = URL.createObjectURL(file);

  //     img.onload = () => {
  //       const ratio = img.width / img.height;
  //       URL.revokeObjectURL(url);

  //       // allow small tolerance (±0.05)
  //       resolve(Math.abs(ratio - expectedRatio) < 0.05);
  //     };

  //     img.onerror = () => resolve(false);
  //     img.src = url;
  //   });
  // };

  /* ================= INPUT VALIDATION HELPER ================= */

  const allowedRegex = /^[A-Za-z0-9()&_\-+=\[\]{}:;'",.?/₹$!@%*\s]*$/;

  const handleValidatedInput = (
    value: string,
    updateFn: (val: string) => void,
  ) => {
    if (!allowedRegex.test(value)) return;
    updateFn(value);
  };

  const handleValidatedPaste = (
    e: React.ClipboardEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const paste = e.clipboardData.getData("text");
    if (!allowedRegex.test(paste)) {
      e.preventDefault();
    }
  };

  return (
    <section className={`${styles.editNews} py-4`}>
      <Card className={`${styles.cardCommon} p-1 p-sm-3 p-md-4`}>
        <Card.Body>
          <h4 className={styles.pageTitle}>{"Edit Event"}</h4>

          <Form>
            <Row className="g-3">
              {/* TITLE */}
              <Col xs={12}>
                <Form.Group>
                  <Form.Label className={styles.floatingLabelStyle}>
                    Title <span className={styles.required}>*</span>
                  </Form.Label>
                  <Form.Control
                    className={styles.inputBox}
                    value={form.Title || ""}
                    maxLength={255}
                    disabled={!canEditFields}
                    // onChange={(e) => {
                    //   if (!canEditFields) return;
                    //   setForm({ ...form, Title: e.target.value });
                    // }}
                    onChange={(e) => {
                      if (!canEditFields) return;

                      handleValidatedInput(e.target.value, (val) =>
                        setForm({ ...form, Title: val }),
                      );
                    }}
                    onPaste={handleValidatedPaste}
                  />
                  <small style={{ color: (form.Title || "").length > 250 ? "red" : "#666" }}>
  {(form.Title || "").length}/255 characters
</small>
                </Form.Group>
              </Col>

              {/* Description */}
              {/* <Col xs={12}>
                <Form.Group>
                  <Form.Label className={styles.floatingLabelStyle}>
                    Description <span className={styles.required}>*</span>
                  </Form.Label>

                  <div className={styles.quillWrapper}> 
                    <QuillEditor
                      theme="snow"
                      value={form?.MainDescription || ""}
                      readOnly={!canEditFields}
                      onChange={(val: string) => {
                        if (!canEditFields) return;
                        setForm({ ...form, MainDescription: val });
                      }}
                      modules={modules}
                      formats={formats}
                      placeholder="Enter news content"
                    />
                  </div>
                </Form.Group>
              </Col> */}

              {/* Dl group */}
              <Col md={4}>
                <Form.Group>
                  <Form.Label className={styles.floatingLabelStyle}>
                    DL Group <span className={styles.required}>*</span>
                  </Form.Label>

                  {!canEditFields ? (
                    <Form.Control
                      className={styles.inputBox}
                      disabled
                      value={
                        dlGroups && dlGroups.length > 0
                          ? dlGroups.map((g) => g.label).join(", ")
                          : ""
                      }
                    />
                  ) : (
                    <div style={{ marginBottom: "0 px" }}>
                      <PeoplePickerCustom
                        context={context}
                        isMulti
                        selectedValue={dlGroups}
                        // onChange={(val: Option[] | null) => {
                        //   if (!canEditFields) return;

                        //   // UI update
                        //   setDlGroups(val || []);

                        //   // Save to SharePoint
                        //   setForm({
                        //     ...form,
                        //     DLGroupId: {
                        //       results: val?.map((v) => Number(v.value)) || [],
                        //     },
                        //   });
                        // }}
                        onChange={(val: Option | Option[] | null) => {
  if (!canEditFields) return;

  const normalized = !val
    ? []
    : Array.isArray(val)
    ? val
    : [val];

  setDlGroups(normalized);

  setForm({
    ...form,
    DLGroupId: {
      results: normalized.map((v) => Number(v.value)),
    },
  });
}} 
                      />
                    </div>
                  )}
                </Form.Group>
              </Col>

              {/* SEND MAIL */}
              <Col md={4}>
                <Form.Group>
                  <Form.Label className={styles.floatingLabelStyle}>
                    Send Mail <span className={styles.required}>*</span>
                  </Form.Label>
                  <Form.Select
                    className={styles.inputBox}
                    value={form.Sendmail ? "Yes" : "No"}
                    disabled={!canEditFields}
                    onChange={(e) => {
                      if (!canEditFields) return;
                      setForm({ ...form, Sendmail: e.target.value === "Yes" });
                    }}
                  >
                    <option>No</option>
                    <option>Yes</option>
                  </Form.Select>
                </Form.Group>
              </Col>

              {/* EVENT TYPE */}
              <Col md={4}>
                <Form.Group>
                  <Form.Label className={styles.floatingLabelStyle}>
                    Event Type <span className={styles.required}>*</span>
                  </Form.Label>
                  {/* <Form.Select
                    className={styles.inputBox}
                    value={selectedEventTypeKey}
                    disabled={!canEditFields}
                    onChange={(e) => {
                      const key = e.target.value;
                      setSelectedEventTypeKey(key);

                      const label =
                        eventTypeOptions.find((x) => x.key === key)?.text || "";

                      setForm({
                        ...form,
                        EventType: key ? { Label: label, TermGuid: key } : null,
                      });
                    }}
                  >
                    <option value="">Select</option>
                    {eventTypeOptions.map((t) => (
                      <option key={t.key} value={t.key}>
                        {t.text}
                      </option>
                    ))}
                  </Form.Select> */}
                  <TaxonomyPicker
                    context={context as any}
                    allowMultipleSelections={false}
                    label=""
                    termsetNameOrID="7b5de19a-32f9-4e96-bcc4-ede23914510b"
                    anchorId="e9685738-8ce8-43c1-b224-70bf44692b0c"
                    panelTitle="Select News Type"
                    initialValues={eventType}
                    onChange={(terms) => {
                      setEventType(terms || []);

                      if (terms && terms.length > 0) {
                        const selected = terms[0];

                        setForm({
                          ...form,
                          EventType: {
                            Label: selected.name,
                            TermGuid: selected.key,
                          },
                        });
                      } else {
                        setForm({
                          ...form,
                          EventType: null,
                        });
                      }
                    }}
                    isTermSetSelectable={false}
                    disabled={!canEditFields}
                  />
                </Form.Group>
              </Col>

              {/* RELATED URL */}
              <Col md={8}>
                <Form.Group>
                  <Form.Label className={styles.floatingLabelStyle}>
                    Related Site URL
                  </Form.Label>
                  {/* <Form.Control
                    className={styles.inputBox}
                    value={form.RelatedSiteURL || ""}
                    disabled={!canEditFields}
                    onChange={(e) => {
                      if (!canEditFields) return;
                      setForm({ ...form, RelatedSiteURL: e.target.value });
                    }}
                  /> */}
                  <Form.Control
                    className={styles.inputBox}
                    value={form.RelatedSiteURL || ""}
                    disabled={!canEditFields}
                    onChange={(e) => {
                      if (!canEditFields) return;

                      const value = e.target.value.trim();
                      setForm({ ...form, RelatedSiteURL: value });

                      if (!isValidUrl(value)) {
                        setUrlError("Enter valid URL (http/https only).");
                      } else {
                        setUrlError("");
                      }
                    }}
                  />

                  {urlError && (
                    <div
                      style={{
                        color: "red",
                        fontSize: "12px",
                        marginTop: "2px",
                      }}
                    >
                      {urlError}
                    </div>
                  )}
                </Form.Group>
              </Col>

              {/* ConfidentialityIndex */}
              <Col xs={12} sm={12} md={4}>
                <Form.Group>
                  <Form.Label className={styles.floatingLabelStyle}>
                    Confidentiality Index{" "}
                    {/* <span className={styles.required}>*</span> */}
                  </Form.Label>

                  <Form.Control
                    disabled
                    className={styles.inputBox}
                    type="text"
                    value={form.ConfidentialityIndex?.Label || "Confidential"}
                    readOnly
                  />
                </Form.Group>
              </Col>

              {/* ArchivalPolicy */}
              <Col xs={12} sm={6} md={4}>
                <Form.Group>
                  <Form.Label className={styles.floatingLabelStyle}>
                    Archival Policy
                    {/* <span className={styles.required}>*</span> */}
                  </Form.Label>

                  <Form.Control
                    disabled
                    className={styles.inputBox}
                    type="text"
                    value={
                      form.ArchivalPolicy?.Label || "As Per Company Policy"
                    }
                    readOnly
                  />
                </Form.Group>
              </Col>

              {/* EVENT FROM */}

              <Col xs={12} sm={6} md={4}>
                <Form.Group controlId="eventDate" className="">
                  <Form.Label className={styles.floatingLabelStyle}>
                    Event From Date<span className={styles.required}>*</span>
                  </Form.Label>

                  <Form.Control
                    className={styles.inputBox}
                    type="date"
                    // min={(() => {
                    //   const d = new Date(); // today

                    //   const year = d.getFullYear();
                    //   const month = ("0" + (d.getMonth() + 1)).slice(-2);
                    //   const day = ("0" + d.getDate()).slice(-2);

                    //   return `${year}-${month}-${day}`; // YYYY-MM-DD
                    // })()}
                    value={form.EventDate || ""}
                    disabled={!canEditFields}
                    onChange={(e) => {
                      if (!canEditFields) return;
                      setForm({ ...form, EventDate: e.target.value });
                    }}
                    required
                  />
                </Form.Group>
              </Col>

              {/* EVENT TO */}
              <Col md={4}>
                <Form.Group>
                  <Form.Label className={styles.floatingLabelStyle}>
                    Event To Date <span className={styles.required}>*</span>
                  </Form.Label>
                  <Form.Control
                    type="date"
                    // min={(() => {
                    //   const d = new Date(); // today

                    //   const year = d.getFullYear();
                    //   const month = ("0" + (d.getMonth() + 1)).slice(-2);
                    //   const day = ("0" + d.getDate()).slice(-2);

                    //   return `${year}-${month}-${day}`; // YYYY-MM-DD
                    // })()}
                    className={styles.inputBox}
                    value={form.EventEndDate || ""}
                    disabled={!canEditFields}
                    onChange={(e) => {
                      if (!canEditFields) return;
                      setForm({ ...form, EventEndDate: e.target.value });
                    }}
                  />
                </Form.Group>
              </Col>

              {/* APPROVER */}
              <Col md={4}>
                <Form.Group>
                  <Form.Label className={styles.floatingLabelStyle}>
                    Approver <span className={styles.required}>*</span>
                  </Form.Label>
                  {/* <Form.Select
                    className={styles.inputBox}
                    value={selectedApprover}
disabled={disableWorkflowDropdowns} 
                    onChange={(e) => {
                      const val = e.target.value;
                      setSelectedApprover(val);

                      setForm({
                        ...form,
                        AssignTo: val ? [Number(val)] : [],
                      });
                    }}
                  > */}
                  <Form.Select
                    className={styles.inputBox}
                    value={form.AssignTo?.[0] || ""}
                    disabled={disableWorkflowDropdowns}
                    onChange={(e) => {
                      const val = e.target.value;

                      setForm({
                        ...form,
                        AssignTo: val ? [Number(val)] : [],
                      });
                    }}
                  >
                    <option value="">Select</option>
                    {approvers.map((u) => (
                      <option key={u.Id} value={u.Id}>
                        {u.Title}
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </Col>

              {/* CONTENT MANAGER */}
              <Col md={4}>
                <Form.Group>
                  <Form.Label className={styles.floatingLabelStyle}>
                    Content Manager <span className={styles.required}>*</span>
                  </Form.Label>
                  <Form.Select
                    className={styles.inputBox}
                    value={selectedContentManager}
                    disabled={disableWorkflowDropdowns}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSelectedContentManager(val);

                      setForm({
                        ...form,
                        FollowOnActionBy: val ? [Number(val)] : [],
                      });
                    }}
                  >
                    <option value="">Select</option>
                    {contentManagers.map((u) => (
                      <option key={u.Id} value={u.Id}>
                        {u.Title}
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </Col>

              {/* VIEW BY */}
              <Col md={4}>
                <Form.Label className={styles.floatingLabelStyle}>
                  View By
                </Form.Label>
                {canEditFields ? (
                  <PeoplePickerCustom
                    context={context}
                    isClearable={true}
                    selectedValue={viewBy}
                    onChange={(val) =>
                      setForm({
                        ...form,
                        ViewBy: val ? [Number((val as any).value)] : [],
                      })
                    }
                  />
                ) : (
                  <Form.Group>
                    <Form.Control
                      className={styles.inputBox}
                      disabled
                      value={viewBy?.label || ""}
                    />
                  </Form.Group>
                )}
              </Col>

              {/* THUMBNAIL */}
              <Row className="g-3">
                {/* Thumbnail */}
                <Col xs={12} md={6}>
                  <Form.Group controlId="thumbnail">
                    <Form.Label className={styles.floatingLabelStyle}>
                      Upload Thumbnail{" "}
                      <span className={styles.required}>*</span>{" "}
                    </Form.Label>

                    <Form.Control
                      className={styles.inputBox}
                      type="file"
                      disabled={!canEditFields}
                      accept=".bmp,.gif,.png,.jpg,.jpeg"
                      onChange={async (
                        e: React.ChangeEvent<HTMLInputElement>,
                      ) => {
                        if (!canEditFields) return;

                        const file = e.target.files?.[0];
                        if (!file) return;

                        /* ---------- EXTENSION CHECK ---------- */
                        const allowedExtensions = [
                          "bmp",
                          "gif",
                          "png",
                          "jpg",
                          "jpeg",
                        ];
                        const fileExt = file.name
                          .split(".")
                          .pop()
                          ?.toLowerCase();

                        if (!fileExt || !allowedExtensions.includes(fileExt)) {
                          setPopupType("danger");
                          setPopupMessage(
                            "Invalid file type. Allowed: bmp, gif, png, jpg, jpeg",
                          );
                          setShowPopup(true);
                          e.target.value = "";
                          return;
                        }

                        /* ---------- SIZE CHECK ---------- */
                        if (file.size > 2 * 1024 * 1024) {
                          setPopupType("danger");
                          setPopupMessage("Image must be less than 2MB");
                          setShowPopup(true);
                          e.target.value = "";
                          return;
                        }

                        /* ---------- RATIO CHECK (16:9) ---------- */
                        // const validRatio = await validateImageRatio(
                        //   file,
                        //   9 / 16,
                        // );

                        // if (!validRatio) {
                        //   setPopupType("danger");
                        //   setPopupMessage(
                        //     "Thumbnail must be 9:16 ratio (example 720x1280)",
                        //   );
                        //   setShowPopup(true);
                        //   e.target.value = "";
                        //   return;
                        // }

                        /* ---------- SUCCESS ---------- */
                        setThumbnailFile(file);
                        setForm({ ...form, Thumbnail: file.name });
                      }}
                    />
                    <small>
                      (Image should be less than 2MB and allowed bmp, gif, png,
                      jpg, jpeg)
                    </small>

                    {form.Thumbnail && (
                      <div className="mt-2">
                        <small className="text-muted">
                          Saved File: {form.Thumbnail}
                        </small>
                      </div>
                    )}
                  </Form.Group>
                </Col>

                {/* ThumbnailCaption */}
                <Col xs={12} md={6}>
                  <Form.Group controlId="thumbnailCaption">
                    <Form.Label className={styles.floatingLabelStyle}>
                      Thumbnail Caption
                    </Form.Label>
                    <Form.Control
                      className={styles.inputBox}
                      type="text"
                      placeholder="Thumbnail caption"
                      value={form.ThumbnailCaption || ""}
                      disabled={!canEditFields}
                      // onChange={(e) => {
                      //   if (!canEditFields) return;
                      //   setForm({ ...form, ThumbnailCaption: e.target.value });
                      // }}
                      onChange={(e) => {
                        if (!canEditFields) return;

                        handleValidatedInput(e.target.value, (val) =>
                          setForm({ ...form, ThumbnailCaption: val }),
                        );
                      }}
                      onPaste={handleValidatedPaste}
                    />
                  </Form.Group>
                </Col>
              </Row>

              {/* Additional info + Comments */}

              <Row className="g-3">
                <Col xs={12} sm={6} md={4}>
                  <Form.Group controlId="additionalInfo1" className="">
                    <Form.Label className={styles.floatingLabelStyle}>
                      Additional Info 1
                    </Form.Label>

                    <Form.Control
                      className={styles.inputBox}
                      type="text"
                      value={form.AdditionalInformation1 || ""}
                      disabled={!canEditFields}
                      // onChange={(e) => {
                      //   if (!canEditFields) return;
                      //   setForm({
                      //     ...form,
                      //     AdditionalInformation1: e.target.value,
                      //   });
                      // }}
                      onChange={(e) => {
                        if (!canEditFields) return;

                        handleValidatedInput(e.target.value, (val) =>
                          setForm({
                            ...form,
                            AdditionalInformation1: val,
                          }),
                        );
                      }}
                      onPaste={handleValidatedPaste}
                    />
                  </Form.Group>
                </Col>

                <Col xs={12} sm={6} md={4}>
                  <Form.Group controlId="additionalInfo2" className="">
                    <Form.Label className={styles.floatingLabelStyle}>
                      Additional Info 2
                    </Form.Label>

                    <Form.Control
                      className={styles.inputBox}
                      type="text"
                      value={form.AdditionalInformation2 || ""}
                      disabled={!canEditFields}
                      // onChange={(e) => {
                      //   if (!canEditFields) return;
                      //   setForm({
                      //     ...form,
                      //     AdditionalInformation2: e.target.value,
                      //   });
                      // }}
                      onChange={(e) => {
                        if (!canEditFields) return;

                        handleValidatedInput(e.target.value, (val) =>
                          setForm({
                            ...form,
                            AdditionalInformation2: val,
                          }),
                        );
                      }}
                      onPaste={handleValidatedPaste}
                    />
                  </Form.Group>
                </Col>

                <Col xs={12} sm={6} md={4}>
                  <Form.Group controlId="additionalInfo3" className="">
                    <Form.Label className={styles.floatingLabelStyle}>
                      Additional Info 3
                    </Form.Label>

                    <Form.Control
                      className={styles.inputBox}
                      type="text"
                      value={form.AdditionalInformation3 || ""}
                      disabled={!canEditFields}
                      // onChange={(e) => {
                      //   if (!canEditFields) return;
                      //   setForm({
                      //     ...form,
                      //     AdditionalInformation3: e.target.value,
                      //   });
                      // }}
                      onChange={(e) => {
                        if (!canEditFields) return;

                        handleValidatedInput(e.target.value, (val) =>
                          setForm({
                            ...form,
                            AdditionalInformation3: val,
                          }),
                        );
                      }}
                      onPaste={handleValidatedPaste}
                    />
                  </Form.Group>
                </Col>
              </Row>

              <Row className="g-3">
                <Col>
                  <Form.Group controlId="comments" className="">
                    <Form.Label className={styles.floatingLabelStyle}>
                      Comment
                    </Form.Label>

                    <Form.Control
                      as="textarea"
                      ref={commentRef}
                      value={form.Comments || ""}
                      disabled={!canEditComment}
                      style={{
                        minHeight: "50px",
                        resize: "none",
                        overflow: "hidden",
                      }}
                      // onChange={(e) => {
                      //   if (!canEditComment) return;

                      //   e.target.style.height = "auto";
                      //   e.target.style.height = `${Math.max(e.target.scrollHeight, 50)}px`;

                      //   setForm({ ...form, Comments: e.target.value });
                      // }}
                      onChange={(e) => {
                        if (!canEditComment) return;

                        e.target.style.height = "auto";
                        e.target.style.height = `${Math.max(e.target.scrollHeight, 50)}px`;

                        handleValidatedInput(e.target.value, (val) =>
                          setForm({ ...form, Comments: val }),
                        );
                      }}
                      onPaste={handleValidatedPaste}
                    />
                  </Form.Group>
                </Col>
              </Row>
            </Row>

            {/* ================= BUTTONS ================= */}

            {/* Buttons */}
            <Row className="mt-4">
              <div className="d-flex flex-column flex-md-row gap-2">
                {/* Preview */}
                <Button
                  className={`${styles.primaryOutlineBtn} btn`}
                  onClick={onPreviewPopup}
                >
                  Preview
                </Button>

                {/* Save */}
                {canShowSaveButton && (
                  <Button
                    className={`${styles.primaryBtn} btn`}
                    // onClick={onSaveDraft}
                    onClick={async () => {
                      if (urlError) {
                        setPopupType("danger");
                        setPopupMessage(urlError);
                        setShowPopup(true);
                        return;
                      }
                      await onSaveDraft();
                    }}
                  >
                    Save
                  </Button>
                )}

                <div className="ms-md-auto d-flex flex-column flex-md-row gap-2 px-md-3">
                  {/* Approve / Reject / Reassign */}
                  {canShowApproveRejectButtons && (
                    <>
                      <Button
                        className={styles.reassignBtn}
                        onClick={onReAssign}
                      >
                        ReAssign
                      </Button>

                      <Button className={styles.approveBtn} onClick={onApprove}>
                        Approve
                      </Button>

                      <Button className={styles.rejectBtn} onClick={onReject}>
                        Reject
                      </Button>
                    </>
                  )}

                  {/* Delete */}
                  {canShowDeleteButton && (
                    <Button
                      variant="outline-danger"
                      className={styles.deleteBtn}
                      onClick={onDelete}
                    >
                      Delete
                    </Button>
                  )}

                  {/* Cancel */}
                  <Button
                    className={`${styles.primaryOutlineBtn} btn`}
                    onClick={onBack}
                  >
                    Cancel
                  </Button>

                  {/* Submit */}
                  {canShowSubmitButton && (
                    <Button
                      className={`${styles.primaryBtn} btn`}
                      // onClick={onSubmit}
                      onClick={async () => {
                        if (urlError) {
                          setPopupType("danger");
                          setPopupMessage(urlError);
                          setShowPopup(true);
                          return;
                        }
                        await onSubmit();
                      }}
                    >
                      Submit
                    </Button>
                  )}
                </div>
              </div>
            </Row>
          </Form>
        </Card.Body>
      </Card>

      {/* Popup Modal */}
      <PopupModal
        show={showPopup}
        type={popupType}
        message={popupMessage}
        onClose={async (result?: "yes" | "no") => {
          // Cancel clicked
          if (popupType === "confirm" && result === "no") {
            setConfirmAction(null);
            setShowPopup(false);
            return;
          }

          // Confirm YES clicked
          if (popupType === "confirm" && result === "yes" && confirmAction) {
            const action = confirmAction;
            setConfirmAction(null); // 🔹 clear first
            setShowPopup(false); // 🔹 close confirm popup FIRST
            await action(); // 🔹 run reassignment → will show SUCCESS popup
            return;
          }

          // Normal close (OK button)
          setShowPopup(false);

          if (popupType === "success") {
            if (refreshList) await refreshList();
            onBack();
          }
        }}
      />
    </section>
  );
};

export default EventEditForm;
 